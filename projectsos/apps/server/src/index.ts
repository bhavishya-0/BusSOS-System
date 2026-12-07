import "dotenv/config";
import http from "node:http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { Server as SocketIOServer } from "socket.io";
import { PrismaClient } from "@prisma/client";
import { jwtVerify } from "jose";
import {
  createIncidentSchema,
  hasPermission,
  updateBusStatusSchema,
  updateIncidentActionSchema,
  type UserRole,
} from "@bussos/shared";

const prisma = new PrismaClient();
const PORT = Number(process.env.SERVER_PORT || 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:3000";
const COOKIE_NAME = process.env.AUTH_COOKIE_NAME || "bussos_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET must be set in production");
    }
    return new TextEncoder().encode("bussos-ephemeral-dev-only-secret-do-not-use-in-prod");
  }
  return new TextEncoder().encode(secret);
}

interface AuthedUser {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

async function verifyToken(token?: string): Promise<AuthedUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || !payload.role || !payload.email) return null;
    return {
      sub: payload.sub,
      email: String(payload.email),
      name: String(payload.name || ""),
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

const app = express();
app.use(helmet());
app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "4mb" }));

app.use(
  "/api",
  rateLimit({
    windowMs: 60_000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: CORS_ORIGIN, credentials: true },
});

io.use(async (socket, next) => {
  const rawCookie = socket.handshake.headers.cookie || "";
  const match = rawCookie.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  const token =
    (socket.handshake.auth?.token as string | undefined) ||
    (match ? decodeURIComponent(match[1]) : undefined);
  const user = await verifyToken(token);
  if (!user) {
    return next(new Error("Unauthorized socket connection"));
  }
  socket.data.user = user;
  next();
});

io.on("connection", (socket) => {
  const user = socket.data.user as AuthedUser;
  socket.join(`user:${user.sub}`);
  if (user.role === "OPERATOR" || user.role === "ADMIN") {
    socket.join("control-room");
  }
  socket.emit("connected", { userId: user.sub, role: user.role });

  socket.on("bus:telemetry", async (data: { busId: string; latitude: number; longitude: number; speedKmh?: number }) => {
    if (!hasPermission(user.role, "bus:update_status")) return;
    try {
      const bus = await prisma.bus.update({
        where: { id: data.busId },
        data: {
          latitude: data.latitude,
          longitude: data.longitude,
          speedKmh: data.speedKmh ?? 30,
          lastTelemetryAt: new Date(),
        },
      });
      io.to("control-room").emit("bus:updated", bus);
    } catch {
      // ignore karo iss invalid bus telemetry ko
    }
  });
});

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", project: "BusSOS", service: "BusSOS Real-Time Socket Gateway", database: "connected" });
  } catch (err) {
    res.status(503).json({ status: "degraded", error: err instanceof Error ? err.message : "DB error" });
  }
});

app.post("/api/incidents", async (req, res) => {
  const token = req.cookies?.[COOKIE_NAME] || req.headers.authorization?.replace(/^Bearer\s+/, "");
  const user = await verifyToken(token);
  if (!user || !hasPermission(user.role, "incident:create")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = createIncidentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const idempotencyKey = parsed.data.idempotencyKey || `${user.sub}-${Date.now()}`;
  const existing = await prisma.incident.findUnique({ where: { idempotencyKey } });
  if (existing) {
    res.json({ incident: existing, duplicate: true });
    return;
  }

  const code = `${parsed.data.isSos ? "SOS" : "INC"}-${Math.floor(4000 + Math.random() * 5999)}`;
  const incident = await prisma.incident.create({
    data: {
      code,
      idempotencyKey,
      reporterId: user.sub,
      busId: parsed.data.busId ?? null,
      routeId: parsed.data.routeId ?? null,
      category: parsed.data.category,
      severity: parsed.data.severity ?? "HIGH",
      status: "SUBMITTED",
      description: parsed.data.description || "Reported via real-time socket gateway",
      latitude: parsed.data.latitude ?? null,
      longitude: parsed.data.longitude ?? null,
      locationLabel: parsed.data.locationLabel ?? null,
      isSos: Boolean(parsed.data.isSos),
      isAnonymous: Boolean(parsed.data.isAnonymous),
      capturedOffline: Boolean(parsed.data.capturedOffline),
    },
  });

  io.to("control-room").emit("incident:created", incident);
  res.status(201).json({ incident, duplicate: false });
});

app.patch("/api/incidents/:id", async (req, res) => {
  const token = req.cookies?.[COOKIE_NAME] || req.headers.authorization?.replace(/^Bearer\s+/, "");
  const user = await verifyToken(token);
  if (!user || !hasPermission(user.role, "incident:acknowledge")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const parsed = updateIncidentActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid update payload" });
    return;
  }

  const nextStatus =
    parsed.data.action === "ACKNOWLEDGE"
      ? "ACKNOWLEDGED"
      : parsed.data.action === "RESOLVE"
      ? "RESOLVED"
      : parsed.data.action === "CLOSE"
      ? "CLOSED"
      : parsed.data.status;

  const updated = await prisma.incident.update({
    where: { id: req.params.id },
    data: {
      ...(nextStatus ? { status: nextStatus } : {}),
      ...(parsed.data.action === "ESCALATE" ? { severity: "CRITICAL" } : {}),
    },
  });

  io.to("control-room").emit("incident:updated", updated);
  if (updated.reporterId) {
    io.to(`user:${updated.reporterId}`).emit("incident:updated", updated);
  }
  res.json({ incident: updated });
});

app.patch("/api/buses/:id", async (req, res) => {
  const token = req.cookies?.[COOKIE_NAME] || req.headers.authorization?.replace(/^Bearer\s+/, "");
  const user = await verifyToken(token);
  if (!user || !hasPermission(user.role, "bus:update_status")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = updateBusStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid bus update" });
    return;
  }
  const bus = await prisma.bus.update({
    where: { id: req.params.id },
    data: { ...parsed.data, lastTelemetryAt: new Date() },
  });
  io.to("control-room").emit("bus:updated", bus);
  res.json({ bus });
});
server.listen(PORT, () => {
  console.log(`[BusSOS Express + Socket.IO] Listening on http://localhost:${PORT}`);
});
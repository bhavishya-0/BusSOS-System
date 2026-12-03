import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Permission, type UserRole } from "@bussos/shared";
import { prisma } from "./prisma";

export const COOKIE_NAME = process.env.AUTH_COOKIE_NAME || "bussos_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET environment variable must be configured in production.");
    }
    // Ephemeral dev fallback when .env is omitted locally; never used in production.
    return new TextEncoder().encode("bussos-ephemeral-dev-only-secret-do-not-use-in-prod");
  }
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash.startsWith("scrypt:")) return false;
  const [, salt, originalHex] = storedHash.split(":");
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  isDemo: boolean;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    isDemo: payload.isDemo,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || !payload.role || !payload.email) return null;
    return {
      sub: payload.sub,
      email: String(payload.email),
      name: String(payload.name || ""),
      role: payload.role as UserRole,
      isDemo: Boolean(payload.isDemo),
    };
  } catch {
    return null;
  }
}

export async function getSessionFromRequest(req?: NextRequest): Promise<SessionPayload | null> {
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(COOKIE_NAME)?.value;
    if (!token) {
      const authHeader = req.headers.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        token = authHeader.slice(7).trim();
      }
    }
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(COOKIE_NAME)?.value;
  }
  if (!token) return null;
  return verifySessionToken(token);
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function requireAuth(
  req: NextRequest,
  permission?: Permission
): Promise<{ user: SessionPayload } | { error: NextResponse }> {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, isActive: true, role: true, email: true, name: true, isDemo: true },
  });

  if (!dbUser || !dbUser.isActive) {
    return {
      error: NextResponse.json({ error: "Account is inactive or unavailable" }, { status: 401 }),
    };
  }

  const resolvedRole = dbUser.role as UserRole;
  if (permission && !hasPermission(resolvedRole, permission)) {
    return {
      error: NextResponse.json(
        { error: "Insufficient permissions for this operation" },
        { status: 403 }
      ),
    };
  }

  return {
    user: {
      sub: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: resolvedRole,
      isDemo: dbUser.isDemo,
    },
  };
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function writeAuditLog(params: {
  actor?: SessionPayload | null;
  action: string;
  resource: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actor?.sub ?? null,
        actorEmail: params.actor?.email ?? null,
        actorRole: params.actor?.role ?? null,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId ?? null,
        metadata: (params.metadata as object) ?? undefined,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("[AuditLog] Failed to record entry:", err);
  }
}

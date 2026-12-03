import { NextRequest, NextResponse } from "next/server";
import { createRouteSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";

export async function GET() {
  const routes = await prisma.route.findMany({
    orderBy: { routeNumber: "asc" },
    include: {
      stops: { orderBy: { sequence: "asc" } },
      buses: { select: { id: true, busNumber: true, status: true, latitude: true, longitude: true } },
    },
  });

  return NextResponse.json({ routes });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "route:manage");
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = createRouteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid route payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.route.findUnique({
    where: { routeNumber: parsed.data.routeNumber },
  });
  if (existing) {
    return NextResponse.json({ error: "Route number already exists" }, { status: 409 });
  }

  const route = await prisma.route.create({
    data: {
      routeNumber: parsed.data.routeNumber,
      name: parsed.data.name,
      origin: parsed.data.origin,
      destination: parsed.data.destination,
      isActive: parsed.data.isActive,
      coordinates: parsed.data.coordinates,
    },
    include: { stops: true, buses: true },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "ROUTE_CREATED",
    resource: "Route",
    resourceId: route.id,
    metadata: { routeNumber: route.routeNumber },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ route }, { status: 201 });
}

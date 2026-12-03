import { NextRequest, NextResponse } from "next/server";
import { createBusSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";

export async function GET() {
  const buses = await prisma.bus.findMany({
    orderBy: { busNumber: "asc" },
    include: {
      route: { select: { id: true, routeNumber: true, name: true, origin: true, destination: true } },
      assignments: {
        where: { isActive: true },
        include: {
          driver: {
            include: { user: { select: { id: true, name: true, email: true, phone: true } } },
          },
        },
      },
    },
  });

  return NextResponse.json({ buses });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "bus:manage");
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = createBusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bus payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.bus.findFirst({
    where: {
      OR: [
        { busNumber: parsed.data.busNumber },
        { registrationNumber: parsed.data.registrationNumber },
      ],
    },
  });

  if (existing) {
    return NextResponse.json(
      { error: "Bus number or registration number already exists" },
      { status: 409 }
    );
  }

  const bus = await prisma.bus.create({
    data: {
      busNumber: parsed.data.busNumber,
      registrationNumber: parsed.data.registrationNumber,
      capacity: parsed.data.capacity,
      status: parsed.data.status,
      routeId: parsed.data.routeId || null,
      latitude: parsed.data.latitude ?? 37.7749,
      longitude: parsed.data.longitude ?? -122.4194,
    },
    include: { route: true },
  });

  if (parsed.data.driverId) {
    const driverProfile = await prisma.driverProfile.findFirst({
      where: { OR: [{ id: parsed.data.driverId }, { userId: parsed.data.driverId }] },
    });
    if (driverProfile) {
      await prisma.busAssignment.updateMany({
        where: { driverId: driverProfile.id, isActive: true },
        data: { isActive: false, endedAt: new Date() },
      });
      await prisma.busAssignment.create({
        data: { busId: bus.id, driverId: driverProfile.id, isActive: true },
      });
    }
  }

  await writeAuditLog({
    actor: auth.user,
    action: "BUS_CREATED",
    resource: "Bus",
    resourceId: bus.id,
    metadata: { busNumber: bus.busNumber },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ bus }, { status: 201 });
}

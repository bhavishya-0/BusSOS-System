import { NextRequest, NextResponse } from "next/server";
import { updateBusStatusSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";
import { emitRealtimeEvent } from "@/lib/realtime";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "bus:update_status");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateBusStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bus status update", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const bus = await prisma.bus.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.latitude !== undefined ? { latitude: parsed.data.latitude } : {}),
      ...(parsed.data.longitude !== undefined ? { longitude: parsed.data.longitude } : {}),
      ...(parsed.data.gpsStatus !== undefined ? { gpsStatus: parsed.data.gpsStatus } : {}),
      lastTelemetryAt: new Date(),
    },
    include: { route: true },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "BUS_STATUS_UPDATED",
    resource: "Bus",
    resourceId: bus.id,
    metadata: { busNumber: bus.busNumber, status: bus.status },
    ipAddress: getClientIp(req),
  });

  emitRealtimeEvent("bus:updated", {
    busId: bus.id,
    busNumber: bus.busNumber,
    status: bus.status,
    latitude: bus.latitude,
    longitude: bus.longitude,
  });

  return NextResponse.json({ bus });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "bus:manage");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const bus = await prisma.bus.delete({ where: { id } });

  await writeAuditLog({
    actor: auth.user,
    action: "BUS_DELETED",
    resource: "Bus",
    resourceId: id,
    metadata: { busNumber: bus.busNumber },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}

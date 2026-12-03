import { NextRequest, NextResponse } from "next/server";
import { createStopSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "route:manage");
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = createStopSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid stop payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const stop = await prisma.routeStop.create({
    data: parsed.data,
  });

  await writeAuditLog({
    actor: auth.user,
    action: "ROUTE_STOP_CREATED",
    resource: "RouteStop",
    resourceId: stop.id,
    metadata: { name: stop.name, routeId: stop.routeId },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ stop }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, "route:manage");
  if ("error" in auth) return auth.error;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Stop id required" }, { status: 400 });
  }

  await prisma.routeStop.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

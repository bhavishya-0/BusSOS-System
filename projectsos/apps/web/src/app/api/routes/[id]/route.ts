import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "route:manage");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const route = await prisma.route.delete({ where: { id } });

  await writeAuditLog({
    actor: auth.user,
    action: "ROUTE_DELETED",
    resource: "Route",
    resourceId: id,
    metadata: { routeNumber: route.routeNumber },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}

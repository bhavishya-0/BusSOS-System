import { NextRequest, NextResponse } from "next/server";
import { hasPermission, updateIncidentActionSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth } from "@/lib/auth";
import { performIncidentAction } from "@/lib/incident-service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const canReadAll = hasPermission(auth.user.role, "incident:read_all");

  const incident = await prisma.incident.findUnique({
    where: { id },
    include: {
      reporter: { select: { id: true, name: true, email: true, phone: true, role: true } },
      bus: { include: { route: true } },
      route: { include: { stops: { orderBy: { sequence: "asc" } } } },
      attachments: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true, dataUrl: true, createdAt: true } },
      timeline: {
        where: canReadAll ? undefined : { isInternal: false },
        orderBy: { createdAt: "asc" },
      },
      assignments: {
        orderBy: { assignedAt: "desc" },
        include: { operator: { select: { id: true, name: true, email: true } } },
      },
    },
  });

  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  if (!canReadAll && incident.reporterId !== auth.user.sub) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  const auditLogs = canReadAll
    ? await prisma.auditLog.findMany({
        where: { resource: "Incident", resourceId: incident.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      })
    : [];

  return NextResponse.json({
    incident: {
      ...incident,
      reporter: incident.isAnonymous
        ? { id: "anonymous", name: "Anonymous Commuter", email: "protected", phone: null, role: "PASSENGER" }
        : incident.reporter,
    },
    auditLogs,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "incident:acknowledge");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateIncidentActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid action payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const result = await performIncidentAction(id, parsed.data, auth.user, getClientIp(req));
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ incident: result.incident });
}

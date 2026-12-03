import crypto from "node:crypto";
import {
  CATEGORY_META,
  canTransitionIncidentStatus,
  type IncidentCategory,
  type IncidentSeverity,
  type IncidentStatus,
  type createIncidentSchema,
  type updateIncidentActionSchema,
} from "@bussos/shared";
import type { z } from "zod";
import { prisma } from "./prisma";
import { writeAuditLog, type SessionPayload } from "./auth";
import { emitRealtimeEvent } from "./realtime";

export type CreateIncidentInput = z.infer<typeof createIncidentSchema>;
export type UpdateIncidentActionInput = z.infer<typeof updateIncidentActionSchema>;

export async function createIncidentWithIdempotency(
  input: CreateIncidentInput,
  actor: SessionPayload | null,
  ipAddress?: string
) {
  const idempotencyKey = input.idempotencyKey || crypto.randomUUID();

  // Duplicate prevention / Idempotency check
  const existing = await prisma.incident.findUnique({
    where: { idempotencyKey },
    include: {
      bus: { select: { id: true, busNumber: true, registrationNumber: true, status: true } },
      route: { select: { id: true, routeNumber: true, name: true } },
      timeline: { orderBy: { createdAt: "asc" } },
      assignments: { where: { isActive: true }, include: { operator: { select: { id: true, name: true, email: true } } } },
    },
  });

  if (existing) {
    return { incident: existing, duplicate: true };
  }

  let resolvedBusId = input.busId ?? null;
  let resolvedRouteId = input.routeId ?? null;

  if (resolvedBusId) {
    const bus = await prisma.bus.findUnique({
      where: { id: resolvedBusId },
      select: { id: true, routeId: true, busNumber: true },
    });
    if (!bus) {
      resolvedBusId = null;
    } else if (!resolvedRouteId && bus.routeId) {
      resolvedRouteId = bus.routeId;
    }
  }

  if (resolvedRouteId) {
    const route = await prisma.route.findUnique({ where: { id: resolvedRouteId }, select: { id: true } });
    if (!route) resolvedRouteId = null;
  }

  const category = input.category as IncidentCategory;
  const severity = (input.severity ?? CATEGORY_META[category].defaultSeverity) as IncidentSeverity;
  const prefix = input.isSos ? "SOS" : "INC";
  const randomSuffix = Math.floor(3000 + Math.random() * 6999);
  const code = `${prefix}-${randomSuffix}-${crypto.randomBytes(1).toString("hex").toUpperCase()}`;

  const clientCreatedAt = input.clientCreatedAt ? new Date(input.clientCreatedAt) : new Date();
  const syncedAt = new Date();

  const incident = await prisma.incident.create({
    data: {
      code,
      idempotencyKey,
      localId: input.localId ?? null,
      reporterId: actor?.sub ?? null,
      busId: resolvedBusId,
      routeId: resolvedRouteId,
      category,
      severity,
      status: "SUBMITTED",
      description: input.description || `${CATEGORY_META[category].label} reported via ${input.isSos ? "Quick SOS" : "Incident Form"}`,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      locationAccuracy: input.locationAccuracy ?? null,
      locationLabel: input.locationLabel || (input.latitude != null ? "GPS Coordinates Attached" : "Location Unavailable (Reported without GPS)"),
      isSos: Boolean(input.isSos),
      isAnonymous: Boolean(input.isAnonymous),
      capturedOffline: Boolean(input.capturedOffline),
      isDemoData: Boolean(actor?.isDemo),
      clientCreatedAt,
      syncedAt,
      attachments: input.attachment
        ? {
            create: {
              fileName: input.attachment.fileName,
              mimeType: input.attachment.mimeType,
              sizeBytes: input.attachment.sizeBytes,
              dataUrl: input.attachment.dataUrl,
            },
          }
        : undefined,
      timeline: {
        create: {
          actorId: input.isAnonymous ? null : actor?.sub ?? null,
          actorLabel: input.isAnonymous ? "Anonymous Commuter" : actor?.name ?? "Commuter",
          eventType: input.capturedOffline ? "OFFLINE_SYNCED" : input.isSos ? "SOS_TRIGGERED" : "INCIDENT_SUBMITTED",
          toStatus: "SUBMITTED",
          message: input.capturedOffline
            ? "Incident captured offline on device and synchronized reliably upon connection recovery."
            : `${input.isSos ? "Quick SOS" : "Safety incident"} submitted to BusSOS Command Center.`,
        },
      },
    },
    include: {
      bus: { select: { id: true, busNumber: true, registrationNumber: true, status: true } },
      route: { select: { id: true, routeNumber: true, name: true } },
      timeline: { orderBy: { createdAt: "asc" } },
      assignments: { where: { isActive: true }, include: { operator: { select: { id: true, name: true, email: true } } } },
    },
  });

  if (input.capturedOffline) {
    const latencyMs = Math.max(40, Math.min(60000, syncedAt.getTime() - clientCreatedAt.getTime()));
    await prisma.offlineSyncRecord.create({
      data: {
        userId: actor?.sub ?? null,
        incidentId: incident.id,
        localId: input.localId || idempotencyKey,
        idempotencyKey,
        state: "SUBMITTED",
        retryCount: 0,
        latencyMs,
        networkMode: "RESTORED",
      },
    });
  }

  // Notify Operators & Admins in-app
  const opsUsers = await prisma.user.findMany({
    where: { role: { in: ["OPERATOR", "ADMIN"] }, isActive: true },
    select: { id: true },
  });

  if (opsUsers.length > 0) {
    await prisma.notification.createMany({
      data: opsUsers.map((op) => ({
        userId: op.id,
        incidentId: incident.id,
        title: `${incident.isSos ? "SOS ALERT" : "New Incident"}: ${incident.code} (${CATEGORY_META[category].shortLabel})`,
        body: `${incident.description.slice(0, 140)}`,
        severity,
        channel: "IN_APP",
        isSimulated: false,
      })),
    });
  }

  // Simulated Emergency Contact Notification record (honestly flagged as simulated)
  if (incident.isSos && actor?.sub) {
    const contacts = await prisma.emergencyContact.findMany({
      where: { userId: actor.sub, notifyOnSos: true },
    });
    if (contacts.length > 0) {
      await prisma.notification.create({
        data: {
          userId: actor.sub,
          incidentId: incident.id,
          title: `Emergency Contacts Alerted (Simulated SMS Dispatch)`,
          body: `Simulated SMS dispatch prepared for ${contacts.map((c) => c.name).join(", ")}. Real SMS requires SMS_PROVIDER_API_KEY.`,
          severity: "HIGH",
          channel: "SMS_SIMULATED",
          isSimulated: true,
        },
      });
    }
  }

  await writeAuditLog({
    actor,
    action: input.capturedOffline ? "INCIDENT_SYNCED_FROM_OFFLINE" : "INCIDENT_CREATED",
    resource: "Incident",
    resourceId: incident.id,
    metadata: {
      code: incident.code,
      category,
      severity,
      isSos: incident.isSos,
      isAnonymous: incident.isAnonymous,
    },
    ipAddress,
  });

  emitRealtimeEvent(input.capturedOffline ? "incident:synced" : "incident:created", {
    incidentId: incident.id,
    code: incident.code,
    category: incident.category,
    severity: incident.severity,
    status: incident.status,
    isSos: incident.isSos,
  });

  return { incident, duplicate: false };
}

export async function performIncidentAction(
  incidentId: string,
  input: UpdateIncidentActionInput,
  actor: SessionPayload,
  ipAddress?: string
) {
  const existing = await prisma.incident.findUnique({
    where: { id: incidentId },
    include: { reporter: { select: { id: true, name: true } } },
  });

  if (!existing) {
    return { error: "Incident not found", status: 404 as const };
  }

  const now = new Date();
  let nextStatus = existing.status as IncidentStatus;
  let nextSeverity = existing.severity as IncidentSeverity;
  let timelineMessage = input.note || "";
  let eventType: string = input.action;
  let isInternal = false;

  switch (input.action) {
    case "ACKNOWLEDGE":
      nextStatus = "ACKNOWLEDGED";
      timelineMessage = input.note || "Control Room operator acknowledged the incident.";
      break;
    case "ASSIGN":
      nextStatus = existing.status === "SUBMITTED" || existing.status === "ACKNOWLEDGED" ? "ASSIGNED" : (existing.status as IncidentStatus);
      timelineMessage =
        input.note ||
        `Assigned response unit: ${input.responseUnit || "Rapid Transit Safety Team"}.`;
      break;
    case "ESCALATE":
      nextSeverity = "CRITICAL";
      if (existing.status === "SUBMITTED" || existing.status === "ACKNOWLEDGED") {
        nextStatus = "RESPONDING";
      }
      timelineMessage = input.note || "Incident escalated to CRITICAL priority by Control Room.";
      break;
    case "RESOLVE":
      nextStatus = "RESOLVED";
      timelineMessage = input.note || "Incident marked as resolved after safety verification.";
      break;
    case "CLOSE":
      nextStatus = "CLOSED";
      timelineMessage = input.note || "Incident archived and closed.";
      break;
    case "ADD_NOTE":
      isInternal = true;
      eventType = "INTERNAL_NOTE";
      timelineMessage = input.note || "Operator logged an internal note.";
      break;
    case "UPDATE_STATUS":
      if (input.status) {
        nextStatus = input.status;
      }
      if (input.severity) {
        nextSeverity = input.severity;
      }
      timelineMessage = input.note || `Status updated to ${nextStatus}.`;
      break;
  }

  if (!canTransitionIncidentStatus(existing.status as IncidentStatus, nextStatus)) {
    return {
      error: `Invalid status transition from ${existing.status} to ${nextStatus}`,
      status: 400 as const,
    };
  }

  const acknowledgedAt =
    existing.acknowledgedAt ??
    (["ACKNOWLEDGED", "ASSIGNED", "RESPONDING", "RESOLVED", "CLOSED"].includes(nextStatus) ? now : null);
  const resolvedAt =
    existing.resolvedAt ?? (["RESOLVED", "CLOSED"].includes(nextStatus) ? now : null);
  const closedAt = existing.closedAt ?? (nextStatus === "CLOSED" ? now : null);

  const responseTimeSec =
    existing.responseTimeSec ??
    (acknowledgedAt ? Math.max(1, Math.round((acknowledgedAt.getTime() - existing.createdAt.getTime()) / 1000)) : null);
  const resolutionTimeSec =
    existing.resolutionTimeSec ??
    (resolvedAt ? Math.max(1, Math.round((resolvedAt.getTime() - existing.createdAt.getTime()) / 1000)) : null);

  if (input.action === "ASSIGN") {
    const targetOperatorId = input.assigneeId || actor.sub;
    await prisma.incidentAssignment.updateMany({
      where: { incidentId, isActive: true },
      data: { isActive: false },
    });
    await prisma.incidentAssignment.create({
      data: {
        incidentId,
        operatorId: targetOperatorId,
        responseUnit: input.responseUnit || "Metro Safety Response Unit",
        notes: input.note,
        isActive: true,
      },
    });
  }

  const updated = await prisma.incident.update({
    where: { id: incidentId },
    data: {
      status: nextStatus,
      severity: nextSeverity,
      acknowledgedAt,
      resolvedAt,
      closedAt,
      responseTimeSec,
      resolutionTimeSec,
      timeline: {
        create: {
          actorId: actor.sub,
          actorLabel: `${actor.name} (${actor.role})`,
          eventType,
          fromStatus: existing.status,
          toStatus: nextStatus,
          message: timelineMessage,
          isInternal,
        },
      },
    },
    include: {
      bus: { select: { id: true, busNumber: true, registrationNumber: true, status: true } },
      route: { select: { id: true, routeNumber: true, name: true } },
      timeline: { orderBy: { createdAt: "asc" } },
      assignments: {
        where: { isActive: true },
        include: { operator: { select: { id: true, name: true, email: true } } },
      },
    },
  });

  // Notify reporter if status changed and not an internal note
  if (!isInternal && existing.reporterId && existing.reporterId !== actor.sub) {
    await prisma.notification.create({
      data: {
        userId: existing.reporterId,
        incidentId: existing.id,
        title: `Update on ${existing.code}: ${nextStatus}`,
        body: timelineMessage,
        severity: nextSeverity,
        channel: "IN_APP",
      },
    });
  }

  await writeAuditLog({
    actor,
    action: `INCIDENT_${input.action}`,
    resource: "Incident",
    resourceId: existing.id,
    metadata: {
      code: existing.code,
      fromStatus: existing.status,
      toStatus: nextStatus,
      severity: nextSeverity,
      isInternal,
    },
    ipAddress,
  });

  emitRealtimeEvent(input.action === "ESCALATE" ? "incident:escalated" : "incident:updated", {
    incidentId: updated.id,
    code: updated.code,
    status: updated.status,
    severity: updated.severity,
  });

  return { incident: updated, status: 200 as const };
}

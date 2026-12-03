import type { IncidentStatus, UserRole } from "./enums.js";

export type Permission =
  | "sos:create"
  | "incident:create"
  | "incident:read_own"
  | "incident:read_all"
  | "incident:acknowledge"
  | "incident:assign"
  | "incident:escalate"
  | "incident:resolve"
  | "bus:read"
  | "bus:update_status"
  | "bus:manage"
  | "route:read"
  | "route:manage"
  | "user:manage"
  | "analytics:read"
  | "audit:read"
  | "settings:manage";

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  PASSENGER: [
    "sos:create",
    "incident:create",
    "incident:read_own",
    "bus:read",
    "route:read",
  ],
  DRIVER: [
    "sos:create",
    "incident:create",
    "incident:read_own",
    "bus:read",
    "bus:update_status",
    "route:read",
  ],
  OPERATOR: [
    "sos:create",
    "incident:create",
    "incident:read_own",
    "incident:read_all",
    "incident:acknowledge",
    "incident:assign",
    "incident:escalate",
    "incident:resolve",
    "bus:read",
    "bus:update_status",
    "route:read",
    "analytics:read",
    "audit:read",
  ],
  ADMIN: [
    "sos:create",
    "incident:create",
    "incident:read_own",
    "incident:read_all",
    "incident:acknowledge",
    "incident:assign",
    "incident:escalate",
    "incident:resolve",
    "bus:read",
    "bus:update_status",
    "bus:manage",
    "route:read",
    "route:manage",
    "user:manage",
    "analytics:read",
    "audit:read",
    "settings:manage",
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

const VALID_TRANSITIONS: Record<IncidentStatus, readonly IncidentStatus[]> = {
  DRAFT: ["QUEUED_OFFLINE", "SENDING", "SUBMITTED"],
  QUEUED_OFFLINE: ["SENDING", "SUBMITTED", "FAILED"],
  SENDING: ["SUBMITTED", "FAILED", "QUEUED_OFFLINE"],
  SUBMITTED: ["ACKNOWLEDGED", "ASSIGNED", "RESPONDING", "RESOLVED", "CLOSED"],
  ACKNOWLEDGED: ["ASSIGNED", "RESPONDING", "RESOLVED", "CLOSED"],
  ASSIGNED: ["RESPONDING", "RESOLVED", "CLOSED"],
  RESPONDING: ["RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED", "RESPONDING"],
  CLOSED: [],
  FAILED: ["QUEUED_OFFLINE", "SENDING", "SUBMITTED"],
};

export function canTransitionIncidentStatus(
  from: IncidentStatus,
  to: IncidentStatus
): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

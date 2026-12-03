export const USER_ROLES = ["PASSENGER", "DRIVER", "OPERATOR", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const INCIDENT_CATEGORIES = [
  "MEDICAL",
  "ACCIDENT",
  "HARASSMENT",
  "THEFT",
  "BREAKDOWN",
  "FIRE_SMOKE",
  "SECURITY_THREAT",
  "OTHER",
] as const;
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export const INCIDENT_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const INCIDENT_STATUSES = [
  "DRAFT",
  "QUEUED_OFFLINE",
  "SENDING",
  "SUBMITTED",
  "ACKNOWLEDGED",
  "ASSIGNED",
  "RESPONDING",
  "RESOLVED",
  "CLOSED",
  "FAILED",
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const BUS_STATUSES = [
  "ACTIVE",
  "ON_ROUTE",
  "STOPPED",
  "DELAYED",
  "BREAKDOWN",
  "EMERGENCY",
] as const;
export type BusStatus = (typeof BUS_STATUSES)[number];

export const SYNC_QUEUE_STATES = [
  "SAVED_ON_DEVICE",
  "WAITING_FOR_CONNECTION",
  "SENDING",
  "SUBMITTED",
  "ACKNOWLEDGED",
  "FAILED",
] as const;
export type SyncQueueState = (typeof SYNC_QUEUE_STATES)[number];

export const NETWORK_MODES = [
  "CONNECTED",
  "WEAK",
  "OFFLINE",
  "RESTORED",
] as const;
export type NetworkMode = (typeof NETWORK_MODES)[number];

export const CATEGORY_META: Record<
  IncidentCategory,
  { label: string; shortLabel: string; defaultSeverity: IncidentSeverity; color: string; description: string }
> = {
  MEDICAL: {
    label: "Medical Emergency",
    shortLabel: "Medical",
    defaultSeverity: "CRITICAL",
    color: "#FF4D5A",
    description: "Passenger injury, sudden illness, or urgent medical assistance.",
  },
  ACCIDENT: {
    label: "Road Accident",
    shortLabel: "Accident",
    defaultSeverity: "CRITICAL",
    color: "#E63946",
    description: "Collision, severe impact, or traffic crash involving the bus.",
  },
  HARASSMENT: {
    label: "Harassment / Unsafe Behavior",
    shortLabel: "Harassment",
    defaultSeverity: "HIGH",
    color: "#FBBF24",
    description: "Threatening conduct, harassment, or personal safety concern.",
  },
  THEFT: {
    label: "Theft / Robbery",
    shortLabel: "Theft",
    defaultSeverity: "HIGH",
    color: "#FBBF24",
    description: "Pickpocketing, bag snatching, or active robbery onboard.",
  },
  BREAKDOWN: {
    label: "Bus Breakdown",
    shortLabel: "Breakdown",
    defaultSeverity: "MEDIUM",
    color: "#38BDF8",
    description: "Mechanical failure, immobilization, or stranded transit vehicle.",
  },
  FIRE_SMOKE: {
    label: "Fire or Smoke",
    shortLabel: "Fire / Smoke",
    defaultSeverity: "CRITICAL",
    color: "#FF4D5A",
    description: "Visible smoke, electrical burning, or fire hazard onboard.",
  },
  SECURITY_THREAT: {
    label: "Security Threat",
    shortLabel: "Security",
    defaultSeverity: "CRITICAL",
    color: "#E63946",
    description: "Weapon sighting, violent altercation, or severe security risk.",
  },
  OTHER: {
    label: "Other Safety Incident",
    shortLabel: "Other",
    defaultSeverity: "MEDIUM",
    color: "#A1AAB8",
    description: "Any other urgent safety issue requiring control room attention.",
  },
};

export const STATUS_META: Record<
  IncidentStatus,
  { label: string; tone: "neutral" | "amber" | "cyan" | "red" | "green" }
> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  QUEUED_OFFLINE: { label: "Saved on Device", tone: "amber" },
  SENDING: { label: "Sending", tone: "cyan" },
  SUBMITTED: { label: "Submitted to Server", tone: "cyan" },
  ACKNOWLEDGED: { label: "Acknowledged by Control Room", tone: "cyan" },
  ASSIGNED: { label: "Response Assigned", tone: "amber" },
  RESPONDING: { label: "Responding", tone: "red" },
  RESOLVED: { label: "Resolved", tone: "green" },
  CLOSED: { label: "Closed", tone: "green" },
  FAILED: { label: "Sync Failed", tone: "red" },
};

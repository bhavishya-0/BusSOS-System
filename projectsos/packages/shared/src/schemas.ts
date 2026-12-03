import { z } from "zod";
import {
  BUS_STATUSES,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  USER_ROLES,
} from "./enums.js";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/[0-9]/, "Password must include a number"),
  phone: z.string().trim().min(7).max(24).optional().or(z.literal("")),
  role: z.enum(["PASSENGER", "DRIVER"]).default("PASSENGER"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const demoLoginSchema = z.object({
  role: z.enum(USER_ROLES),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8).max(128),
});

export const createIncidentSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
  localId: z.string().trim().max(128).optional(),
  category: z.enum(INCIDENT_CATEGORIES),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  description: z.string().trim().max(2000).optional().default(""),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  locationAccuracy: z.number().min(0).max(50000).nullable().optional(),
  locationLabel: z.string().trim().max(240).optional(),
  busId: z.string().trim().min(1).nullable().optional(),
  routeId: z.string().trim().min(1).nullable().optional(),
  isSos: z.boolean().optional().default(false),
  isAnonymous: z.boolean().optional().default(false),
  capturedOffline: z.boolean().optional().default(false),
  clientCreatedAt: z.string().datetime().optional(),
  attachment: z
    .object({
      fileName: z.string().trim().min(1).max(180),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      sizeBytes: z.number().int().positive().max(2 * 1024 * 1024),
      dataUrl: z.string().max(3_000_000),
    })
    .optional()
    .nullable(),
});

export const syncBatchSchema = z.object({
  items: z.array(createIncidentSchema).min(1).max(25),
});

export const updateIncidentActionSchema = z.object({
  action: z.enum([
    "ACKNOWLEDGE",
    "ASSIGN",
    "UPDATE_STATUS",
    "ESCALATE",
    "RESOLVE",
    "CLOSE",
    "ADD_NOTE",
  ]),
  status: z.enum(INCIDENT_STATUSES).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  assigneeId: z.string().trim().min(1).optional(),
  responseUnit: z.string().trim().max(120).optional(),
  note: z.string().trim().max(1500).optional(),
});

export const createBusSchema = z.object({
  busNumber: z.string().trim().min(2).max(32),
  registrationNumber: z.string().trim().min(3).max(40),
  capacity: z.number().int().min(10).max(200).optional().default(48),
  status: z.enum(BUS_STATUSES).optional().default("ACTIVE"),
  routeId: z.string().trim().nullable().optional(),
  driverId: z.string().trim().nullable().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export const updateBusStatusSchema = z.object({
  status: z.enum(BUS_STATUSES),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  gpsStatus: z.enum(["LOCKED", "DEGRADED", "OFFLINE"]).optional(),
});

export const routeCoordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const createRouteSchema = z.object({
  routeNumber: z.string().trim().min(1).max(24),
  name: z.string().trim().min(3).max(120),
  origin: z.string().trim().min(2).max(120),
  destination: z.string().trim().min(2).max(120),
  isActive: z.boolean().optional().default(true),
  coordinates: z.array(routeCoordinateSchema).min(2).max(100),
});

export const createStopSchema = z.object({
  routeId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  sequence: z.number().int().min(1).max(200),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  deadZoneRisk: z.enum(["LOW", "MODERATE", "HIGH"]).optional().default("LOW"),
});

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  relationship: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(7).max(24),
  notifyOnSos: z.boolean().optional().default(true),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(24).optional(),
  shareLocationByDefault: z.boolean().optional(),
  allowAnonymousReports: z.boolean().optional(),
  notificationEmail: z.boolean().optional(),
  notificationBrowser: z.boolean().optional(),
  notificationSms: z.boolean().optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(USER_ROLES),
  isActive: z.boolean().optional(),
});

export const updateSystemSettingSchema = z.object({
  key: z.string().trim().min(2).max(80),
  value: z.string().trim().max(500),
});

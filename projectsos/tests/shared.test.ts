import { describe, expect, it } from "vitest";
import {
  canTransitionIncidentStatus,
  createIncidentSchema,
  hasPermission,
  registerSchema,
} from "../packages/shared/src/index";

describe("BusSOS Shared Validation & RBAC", () => {
  it("enforces role-based permissions accurately", () => {
    expect(hasPermission("PASSENGER", "sos:create")).toBe(true);
    expect(hasPermission("PASSENGER", "incident:acknowledge")).toBe(false);
    expect(hasPermission("DRIVER", "bus:update_status")).toBe(true);
    expect(hasPermission("DRIVER", "user:manage")).toBe(false);
    expect(hasPermission("OPERATOR", "incident:acknowledge")).toBe(true);
    expect(hasPermission("OPERATOR", "bus:manage")).toBe(false);
    expect(hasPermission("ADMIN", "user:manage")).toBe(true);
  });

  it("validates incident lifecycle transitions", () => {
    expect(canTransitionIncidentStatus("QUEUED_OFFLINE", "SUBMITTED")).toBe(true);
    expect(canTransitionIncidentStatus("SUBMITTED", "ACKNOWLEDGED")).toBe(true);
    expect(canTransitionIncidentStatus("ACKNOWLEDGED", "RESOLVED")).toBe(true);
    expect(canTransitionIncidentStatus("CLOSED", "SUBMITTED")).toBe(false);
  });

  it("allows SOS creation without GPS coordinates (privacy-first)", () => {
    const parsed = createIncidentSchema.safeParse({
      category: "MEDICAL",
      isSos: true,
      latitude: null,
      longitude: null,
      capturedOffline: true,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid attachments and weak registration passwords", () => {
    const weakPw = registerSchema.safeParse({
      name: "Test User",
      email: "test@example.com",
      password: "short",
    });
    expect(weakPw.success).toBe(false);

    const badAttachment = createIncidentSchema.safeParse({
      category: "THEFT",
      attachment: {
        fileName: "malware.exe",
        mimeType: "application/x-msdownload",
        sizeBytes: 1024,
        dataUrl: "data:application/octet-stream;base64,AA==",
      },
    });
    expect(badAttachment.success).toBe(false);
  });
});

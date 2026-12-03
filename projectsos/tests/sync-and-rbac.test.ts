import { describe, expect, it } from "vitest";
import { computeBackoffMs, MAX_SYNC_RETRIES } from "../apps/web/src/lib/sync-engine";
import { hashPassword, verifyPassword, signSessionToken, verifySessionToken } from "../apps/web/src/lib/auth";

describe("BusSOS Offline Backoff & Security Primitives", () => {
  it("computes exponential backoff capped at 32 seconds", () => {
    expect(computeBackoffMs(0)).toBe(2000);
    expect(computeBackoffMs(1)).toBe(4000);
    expect(computeBackoffMs(2)).toBe(8000);
    expect(computeBackoffMs(3)).toBe(16000);
    expect(computeBackoffMs(4)).toBe(32000);
    expect(computeBackoffMs(8)).toBe(32000);
    expect(MAX_SYNC_RETRIES).toBe(5);
  });

  it("hashes and verifies passwords with scrypt timing-safe equality", () => {
    const hash = hashPassword("SafetyFirst2026");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("SafetyFirst2026", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const token = await signSessionToken({
      sub: "user_123",
      email: "operator@bussos.demo",
      name: "Cmdr. Aris",
      role: "OPERATOR",
      isDemo: true,
    });
    const decoded = await verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.sub).toBe("user_123");
    expect(decoded?.role).toBe("OPERATOR");
  });
});

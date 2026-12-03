import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { passwordResetConfirmSchema, passwordResetRequestSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, "auth:reset", 10, 60_000);
  if (limited) return limited;

  const body = await req.json();

  if ("token" in body && "newPassword" in body) {
    const parsed = passwordResetConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reset token or password" }, { status: 400 });
    }
    const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex");
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return NextResponse.json({ error: "Reset token is invalid or expired" }, { status: 400 });
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: hashPassword(parsed.data.newPassword) },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
    return NextResponse.json({ ok: true, message: "Password updated successfully." });
  }

  const parsed = passwordResetRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (user) {
    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60_000),
      },
    });
  }

  // Always return generic confirmation to prevent account enumeration
  return NextResponse.json({
    ok: true,
    simulatedNotice: !process.env.SMTP_HOST
      ? "Email delivery is simulated in this environment (SMTP_HOST not configured). Password reset token generated in database."
      : undefined,
    message: "If an account exists for that email, a password reset instruction has been prepared.",
  });
}

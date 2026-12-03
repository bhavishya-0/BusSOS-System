import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import {
  attachSessionCookie,
  getClientIp,
  hashPassword,
  signSessionToken,
  writeAuditLog,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, "auth:register", 15, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, email, password, phone, role } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const passwordHash = hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        passwordHash,
        role,
        isDemo: false,
        passengerProfile: role === "PASSENGER" ? { create: {} } : undefined,
        driverProfile:
          role === "DRIVER"
            ? {
                create: {
                  licenseNumber: `CDL-REG-${Date.now().toString().slice(-6)}`,
                  badgeCode: `DRV-${Math.floor(1000 + Math.random() * 9000)}`,
                },
              }
            : undefined,
      },
      select: { id: true, email: true, name: true, role: true, isDemo: true },
    });

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isDemo: user.isDemo,
    });

    await writeAuditLog({
      actor: { sub: user.id, email: user.email, name: user.name, role: user.role, isDemo: user.isDemo },
      action: "USER_REGISTERED",
      resource: "User",
      resourceId: user.id,
      ipAddress: getClientIp(req),
    });

    const res = NextResponse.json({ user }, { status: 201 });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("[Register] Error:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}

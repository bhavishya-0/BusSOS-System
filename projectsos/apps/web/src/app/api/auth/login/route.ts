import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import {
  attachSessionCookie,
  getClientIp,
  signSessionToken,
  verifyPassword,
  writeAuditLog,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, "auth:login", 20, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email or password format", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const sessionPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isDemo: user.isDemo,
    };
    const token = await signSessionToken(sessionPayload);

    await writeAuditLog({
      actor: sessionPayload,
      action: "USER_LOGIN",
      resource: "User",
      resourceId: user.id,
      ipAddress: getClientIp(req),
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isDemo: user.isDemo,
      },
    });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("[Login] Error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}

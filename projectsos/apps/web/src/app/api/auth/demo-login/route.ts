import { NextRequest, NextResponse } from "next/server";
import { demoLoginSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import {
  attachSessionCookie,
  getClientIp,
  signSessionToken,
  writeAuditLog,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "false") {
    return NextResponse.json({ error: "Demo mode is disabled" }, { status: 403 });
  }

  const limited = checkRateLimit(req, "auth:demo-login", 30, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = demoLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid demo role" }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: { role: parsed.data.role, isDemo: true, isActive: true },
      orderBy: { createdAt: "asc" },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Demo account not seeded yet. Run database seed." },
        { status: 404 }
      );
    }

    const sessionPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isDemo: true,
    };

    const token = await signSessionToken(sessionPayload);

    await writeAuditLog({
      actor: sessionPayload,
      action: "DEMO_LOGIN",
      resource: "User",
      resourceId: user.id,
      metadata: { role: user.role },
      ipAddress: getClientIp(req),
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isDemo: true,
      },
      demoNotice: "Signed into a clearly labeled BusSOS demo account.",
    });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("[DemoLogin] Error:", err);
    return NextResponse.json({ error: "Demo login failed" }, { status: 500 });
  }
}

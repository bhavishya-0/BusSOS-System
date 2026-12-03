import { NextRequest, NextResponse } from "next/server";
import { updateUserRoleSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "user:manage");
  if ("error" in auth) return auth.error;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      isActive: true,
      isDemo: true,
      createdAt: true,
      driverProfile: { select: { id: true, badgeCode: true, licenseNumber: true } },
    },
  });

  return NextResponse.json({ users });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, "user:manage");
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const userId = typeof body.userId === "string" ? body.userId : "";
  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  const parsed = updateUserRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid role update", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      role: parsed.data.role,
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    },
    select: { id: true, email: true, name: true, role: true, isActive: true, isDemo: true },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "USER_ROLE_UPDATED",
    resource: "User",
    resourceId: updated.id,
    metadata: { role: updated.role, isActive: updated.isActive },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ user: updated });
}

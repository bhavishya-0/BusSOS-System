import { NextRequest, NextResponse } from "next/server";
import { updateSystemSettingSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "settings:manage");
  if ("error" in auth) return auth.error;

  const settings = await prisma.systemSetting.findMany({ orderBy: { key: "asc" } });
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, "settings:manage");
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = updateSystemSettingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid setting payload" }, { status: 400 });
  }

  const setting = await prisma.systemSetting.upsert({
    where: { key: parsed.data.key },
    update: { value: parsed.data.value },
    create: { key: parsed.data.key, value: parsed.data.value },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "SYSTEM_SETTING_UPDATED",
    resource: "SystemSetting",
    resourceId: setting.key,
    metadata: { value: setting.value },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ setting });
}

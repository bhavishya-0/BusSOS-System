import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: auth.user.sub },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.notification.count({
      where: { userId: auth.user.sub, isRead: false },
    }),
  ]);

  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => ({}));
  if (body.markAll) {
    await prisma.notification.updateMany({
      where: { userId: auth.user.sub, isRead: false },
      data: { isRead: true },
    });
  } else if (typeof body.id === "string") {
    await prisma.notification.updateMany({
      where: { id: body.id, userId: auth.user.sub },
      data: { isRead: true },
    });
  }

  const unreadCount = await prisma.notification.count({
    where: { userId: auth.user.sub, isRead: false },
  });

  return NextResponse.json({ ok: true, unreadCount });
}

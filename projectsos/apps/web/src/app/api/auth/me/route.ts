import { NextRequest, NextResponse } from "next/server";
import { updateProfileSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest, requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      isDemo: true,
      isActive: true,
      createdAt: true,
      passengerProfile: true,
      driverProfile: {
        include: {
          busAssignments: {
            where: { isActive: true },
            include: { bus: { include: { route: true } } },
          },
        },
      },
    },
  });

  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile update", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { name, phone, ...prefs } = parsed.data;
  await prisma.user.update({
    where: { id: auth.user.sub },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(phone !== undefined ? { phone } : {}),
    },
  });

  if (Object.keys(prefs).length > 0) {
    await prisma.passengerProfile.upsert({
      where: { userId: auth.user.sub },
      update: prefs,
      create: { userId: auth.user.sub, ...prefs },
    });
  }

  const updated = await prisma.user.findUnique({
    where: { id: auth.user.sub },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      isDemo: true,
      passengerProfile: true,
    },
  });

  return NextResponse.json({ user: updated });
}

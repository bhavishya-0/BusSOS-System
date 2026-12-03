import { NextRequest, NextResponse } from "next/server";
import { emergencyContactSchema } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const contacts = await prisma.emergencyContact.findMany({
    where: { userId: auth.user.sub },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ contacts });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = emergencyContactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid contact", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const contact = await prisma.emergencyContact.create({
    data: {
      userId: auth.user.sub,
      ...parsed.data,
    },
  });

  return NextResponse.json({ contact }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Contact id is required" }, { status: 400 });
  }

  await prisma.emergencyContact.deleteMany({
    where: { id, userId: auth.user.sub },
  });

  return NextResponse.json({ ok: true });
}

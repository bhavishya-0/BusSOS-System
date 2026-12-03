import { NextRequest, NextResponse } from "next/server";
import { createIncidentSchema, hasPermission } from "@bussos/shared";
import { prisma } from "@/lib/prisma";
import { getClientIp, requireAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createIncidentWithIdempotency } from "@/lib/incident-service";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const severity = searchParams.get("severity")?.trim() || "";
  const category = searchParams.get("category")?.trim() || "";
  const routeId = searchParams.get("routeId")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)));

  const canReadAll = hasPermission(auth.user.role, "incident:read_all");

  const where: Record<string, unknown> = {};
  if (!canReadAll) {
    where.reporterId = auth.user.sub;
  }
  if (status && status !== "ALL") where.status = status;
  if (severity && severity !== "ALL") where.severity = severity;
  if (category && category !== "ALL") where.category = category;
  if (routeId && routeId !== "ALL") where.routeId = routeId;
  if (search) {
    where.OR = [
      { code: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { locationLabel: { contains: search, mode: "insensitive" } },
    ];
  }

  const [total, incidents] = await Promise.all([
    prisma.incident.count({ where }),
    prisma.incident.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        reporter: { select: { id: true, name: true, email: true, role: true } },
        bus: { select: { id: true, busNumber: true, registrationNumber: true, status: true } },
        route: { select: { id: true, routeNumber: true, name: true } },
        assignments: {
          where: { isActive: true },
          include: { operator: { select: { id: true, name: true } } },
        },
        timeline: {
          where: canReadAll ? undefined : { isInternal: false },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ]);

  // Privacy: hide reporter identity if incident isAnonymous (even from operators, except keeping id null in projection)
  const sanitized = incidents.map((inc) => ({
    ...inc,
    reporter: inc.isAnonymous
      ? { id: "anonymous", name: "Anonymous Commuter", email: "protected", role: "PASSENGER" }
      : inc.reporter,
  }));

  return NextResponse.json({
    incidents: sanitized,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, "incidents:create", 30, 60_000);
  if (limited) return limited;

  const auth = await requireAuth(req, "incident:create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const parsed = createIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid incident payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await createIncidentWithIdempotency(
      parsed.data,
      auth.user,
      getClientIp(req)
    );

    return NextResponse.json(
      {
        incident: result.incident,
        duplicate: result.duplicate,
      },
      { status: result.duplicate ? 200 : 201 }
    );
  } catch (err) {
    console.error("[Incidents POST] Error:", err);
    return NextResponse.json({ error: "Failed to submit incident" }, { status: 500 });
  }
}

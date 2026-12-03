import { NextRequest, NextResponse } from "next/server";
import { syncBatchSchema } from "@bussos/shared";
import { getClientIp, requireAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createIncidentWithIdempotency } from "@/lib/incident-service";

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, "sync:incidents", 40, 60_000);
  if (limited) return limited;

  const auth = await requireAuth(req, "incident:create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const parsed = syncBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid offline sync batch", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const results = [];
    for (const item of parsed.data.items) {
      const res = await createIncidentWithIdempotency(
        { ...item, capturedOffline: true },
        auth.user,
        getClientIp(req)
      );
      results.push({
        localId: item.localId,
        idempotencyKey: res.incident.idempotencyKey,
        incidentId: res.incident.id,
        code: res.incident.code,
        status: res.incident.status,
        duplicate: res.duplicate,
      });
    }

    return NextResponse.json({ synced: results, count: results.length });
  } catch (err) {
    console.error("[Sync POST] Error:", err);
    return NextResponse.json({ error: "Batch synchronization failed" }, { status: 500 });
  }
}

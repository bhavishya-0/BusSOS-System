import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const isOps = auth.user.role === "OPERATOR" || auth.user.role === "ADMIN";
  const records = await prisma.offlineSyncRecord.findMany({
    where: isOps ? undefined : { userId: auth.user.sub },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      incident: { select: { id: true, code: true, status: true, category: true, isDemoData: true } },
    },
  });

  const successCount = records.filter((r) => r.state === "SUBMITTED" || r.state === "ACKNOWLEDGED").length;
  const failedCount = records.filter((r) => r.state === "FAILED").length;
  const totalRetries = records.reduce((sum, r) => sum + r.retryCount, 0);
  const latencies = records.map((r) => r.latencyMs).filter((x): x is number => x != null);
  const avgLatencyMs = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0;

  return NextResponse.json({
    records,
    metrics: {
      totalSyncRecords: records.length,
      successCount,
      failedCount,
      totalRetries,
      avgLatencyMs,
    },
  });
}

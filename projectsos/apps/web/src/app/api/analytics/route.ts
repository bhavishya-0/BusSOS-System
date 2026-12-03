import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "analytics:read");
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const days = Math.min(365, Math.max(1, Number(searchParams.get("days") || 30)));
  const since = new Date(Date.now() - days * 86_400_000);

  const [incidents, routes, buses, syncRecords] = await Promise.all([
    prisma.incident.findMany({
      where: { createdAt: { gte: since } },
      include: { route: { select: { routeNumber: true, name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.route.findMany({ select: { id: true, routeNumber: true, name: true } }),
    prisma.bus.findMany({ select: { id: true, status: true } }),
    prisma.offlineSyncRecord.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const byCategoryMap = new Map<string, number>();
  const bySeverityMap = new Map<string, number>();
  const byStatusMap = new Map<string, number>();
  const byRouteMap = new Map<string, { route: string; incidents: number; offline: number }>();
  const hotspotMap = new Map<string, { location: string; count: number; critical: number }>();

  for (const r of routes) {
    byRouteMap.set(r.id, { route: `${r.routeNumber}`, incidents: 0, offline: 0 });
  }

  let totalAckSec = 0;
  let ackCount = 0;
  let totalResSec = 0;
  let resCount = 0;
  let offlineCount = 0;
  let demoRecordsCount = 0;

  for (const inc of incidents) {
    if (inc.isDemoData) demoRecordsCount += 1;
    byCategoryMap.set(inc.category, (byCategoryMap.get(inc.category) ?? 0) + 1);
    bySeverityMap.set(inc.severity, (bySeverityMap.get(inc.severity) ?? 0) + 1);
    byStatusMap.set(inc.status, (byStatusMap.get(inc.status) ?? 0) + 1);
    if (inc.capturedOffline) offlineCount += 1;

    if (inc.routeId && byRouteMap.has(inc.routeId)) {
      const entry = byRouteMap.get(inc.routeId)!;
      entry.incidents += 1;
      if (inc.capturedOffline) entry.offline += 1;
    }

    const locKey = inc.locationLabel || "Unlabeled Stop";
    const hot = hotspotMap.get(locKey) ?? { location: locKey, count: 0, critical: 0 };
    hot.count += 1;
    if (inc.severity === "CRITICAL") hot.critical += 1;
    hotspotMap.set(locKey, hot);

    if (inc.responseTimeSec != null) {
      totalAckSec += inc.responseTimeSec;
      ackCount += 1;
    }
    if (inc.resolutionTimeSec != null) {
      totalResSec += inc.resolutionTimeSec;
      resCount += 1;
    }
  }

  const syncSuccess = syncRecords.filter((s) => s.state === "SUBMITTED" || s.state === "ACKNOWLEDGED").length;
  const syncFailed = syncRecords.filter((s) => s.state === "FAILED").length;
  const latencies = syncRecords.map((s) => s.latencyMs).filter((v): v is number => v != null);
  const avgSyncLatencyMs = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0;

  return NextResponse.json({
    summary: {
      totalIncidents: incidents.length,
      activeEmergencies: incidents.filter((i) => !["RESOLVED", "CLOSED"].includes(i.status)).length,
      criticalIncidents: incidents.filter((i) => i.severity === "CRITICAL").length,
      offlineIncidents: offlineCount,
      avgAckTimeSec: ackCount ? Math.round(totalAckSec / ackCount) : 0,
      avgResolutionTimeSec: resCount ? Math.round(totalResSec / resCount) : 0,
      syncSuccessRate: syncRecords.length ? Math.round((syncSuccess / syncRecords.length) * 100) : 100,
      syncFailedCount: syncFailed,
      avgSyncLatencyMs,
      activeBuses: buses.filter((b) => b.status === "ACTIVE" || b.status === "ON_ROUTE").length,
      totalBuses: buses.length,
      includesDemoData: demoRecordsCount > 0,
      demoRecordsCount,
    },
    byCategory: Array.from(byCategoryMap.entries()).map(([name, value]) => ({ name, value })),
    bySeverity: Array.from(bySeverityMap.entries()).map(([name, value]) => ({ name, value })),
    byStatus: Array.from(byStatusMap.entries()).map(([name, value]) => ({ name, value })),
    byRoute: Array.from(byRouteMap.values()),
    hotspots: Array.from(hotspotMap.values()).sort((a, b) => b.count - a.count).slice(0, 8),
  });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      project: "BusSOS",
      service: "BusSOS Real-Time API",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        service: "bussos-web-api",
        database: "unreachable",
        error: err instanceof Error ? err.message : "Database check failed",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}

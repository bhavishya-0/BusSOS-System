"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatusBadge } from "@/components/shared/status-badge";

const ROUTE_DATA = [
  { route: "R-104", online: 14, offline: 5 },
  { route: "R-208", online: 9, offline: 8 },
  { route: "R-315", online: 11, offline: 2 },
  { route: "R-412", online: 6, offline: 4 },
];

const SYNC_RECOVERY_DATA = [
  { hour: "06:00", latencyMs: 280, ackSec: 95 },
  { hour: "09:00", latencyMs: 340, ackSec: 112 },
  { hour: "12:00", latencyMs: 220, ackSec: 84 },
  { hour: "15:00", latencyMs: 310, ackSec: 102 },
  { hour: "18:00", latencyMs: 410, ackSec: 128 },
  { hour: "21:00", latencyMs: 260, ackSec: 89 },
];

export function AnalyticsPreviewSection() {
  return (
    <section className="relative border-t border-[#253244]/70 bg-[#0B1018] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <StatusBadge tone="amber">Demo Analytics Telemetry</StatusBadge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
              Turning Safety Data <span className="text-[#38BDF8]">Into Smarter Journeys.</span>
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-[#A1AAB8] sm:text-base">
              Identify route incident hotspots, monitor response SLA times, and measure offline
              synchronization resilience across your fleet. (Illustrative demo dataset shown below.)
            </p>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Bar Chart: Online vs Offline Incidents per Route */}
          <div className="glass-panel rounded-3xl p-6 lg:col-span-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  Corridor Incident &amp; Dead-Zone Capture
                </h3>
                <p className="text-xs text-[#64748B]">Online submissions vs. Offline-recovered alerts</p>
              </div>
              <StatusBadge tone="cyan">Demo Data</StatusBadge>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ROUTE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#253244" />
                  <XAxis dataKey="route" stroke="#64748B" fontSize={12} />
                  <YAxis stroke="#64748B" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111824",
                      borderColor: "#253244",
                      borderRadius: "12px",
                      color: "#F8FAFC",
                    }}
                  />
                  <Bar dataKey="online" name="Online Submitted" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="offline" name="Captured Offline" fill="#FBBF24" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Area Chart: Sync Latency & Response SLA */}
          <div className="glass-panel rounded-3xl p-6 lg:col-span-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  Sync Recovery Latency &amp; Ack Time
                </h3>
                <p className="text-xs text-[#64748B]">Reconnection sync ms &amp; operator ack seconds</p>
              </div>
              <StatusBadge tone="green">99.4% Sync Success</StatusBadge>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={SYNC_RECOVERY_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#253244" />
                  <XAxis dataKey="hour" stroke="#64748B" fontSize={12} />
                  <YAxis stroke="#64748B" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111824",
                      borderColor: "#253244",
                      borderRadius: "12px",
                      color: "#F8FAFC",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="latencyMs"
                    name="Sync Latency (ms)"
                    stroke="#38BDF8"
                    fill="#38BDF8"
                    fillOpacity={0.18}
                  />
                  <Area
                    type="monotone"
                    dataKey="ackSec"
                    name="Ack Time (s)"
                    stroke="#34D399"
                    fill="#34D399"
                    fillOpacity={0.15}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

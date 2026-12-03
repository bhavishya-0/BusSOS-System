"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, Radio, ShieldAlert } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

const DEMO_INCIDENTS = [
  {
    id: "SOS-2094",
    category: "Medical Emergency",
    severity: "CRITICAL",
    bus: "BUS-419",
    route: "R-208",
    location: "Twin Peaks Underpass",
    status: "RESPONDING",
    operator: "Cmdr. Aris Thorne",
    offlineSynced: true,
    timeline: [
      "19:14:02 · Captured offline in Tunnel Dead Zone",
      "19:15:18 · Auto-synced via idempotency key",
      "19:15:24 · Operator acknowledged alert",
      "19:16:05 · Rapid Safety Unit Bravo-2 dispatched",
    ],
  },
  {
    id: "SOS-2093",
    category: "Fire / Smoke",
    severity: "CRITICAL",
    bus: "BUS-118",
    route: "R-104",
    location: "Union Tunnel Approach",
    status: "SUBMITTED",
    operator: "Unassigned",
    offlineSynced: false,
    timeline: [
      "19:24:10 · Quick SOS triggered onboard BUS-118",
      "19:24:11 · Control Room priority alert raised",
    ],
  },
  {
    id: "INC-2092",
    category: "Harassment",
    severity: "HIGH",
    bus: "BUS-402",
    route: "R-104",
    location: "Market & 5th Plaza",
    status: "ACKNOWLEDGED",
    operator: "Cmdr. Aris Thorne",
    offlineSynced: false,
    timeline: [
      "19:01:40 · Silent SOS report submitted",
      "19:02:15 · Operator acknowledged & alerted driver",
    ],
  },
];

export function ControlRoomPreviewSection() {
  const [selectedId, setSelectedId] = useState(DEMO_INCIDENTS[0].id);
  const [ackIds, setAckIds] = useState<string[]>(["SOS-2094", "INC-2092"]);

  const selected = DEMO_INCIDENTS.find((d) => d.id === selectedId) ?? DEMO_INCIDENTS[0];
  const isAcked = ackIds.includes(selected.id);

  return (
    <section id="control-room" className="relative border-t border-[#253244]/70 bg-[#0B1018] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <StatusBadge tone="cyan">Command Center Preview · Demo Telemetry</StatusBadge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
              Every Incident. <span className="text-[#38BDF8]">One Command Center.</span>
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-[#A1AAB8] sm:text-base">
              Inspect incidents, monitor active buses, track offline-recovered alerts, and
              acknowledge emergencies directly from a dark operations console.
            </p>
          </div>
          <Link
            href="/control-room"
            className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-3 text-xs font-bold text-[#07090D] hover:bg-[#7DD3FC] transition"
          >
            Explore Control Room <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Interactive Embedded Preview Frame */}
        <div className="mt-10 glass-panel overflow-hidden rounded-3xl shadow-2xl">
          {/* Mock Window Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253244] bg-[#07090D]/90 px-5 py-3.5">
            <div className="flex items-center gap-2 font-mono text-xs text-[#A1AAB8]">
              <Radio className="h-4 w-4 text-[#FF4D5A] animate-pulse" />
              <span>BUSSOS EOC // BAY METRO CORRIDOR (DEMO PREVIEW)</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <StatusBadge tone="green">6 Buses Online</StatusBadge>
              <StatusBadge tone="red" pulse>2 Critical</StatusBadge>
            </div>
          </div>

          <div className="grid lg:grid-cols-12">
            {/* Left Map & KPI */}
            <div className="border-b border-[#253244] p-5 lg:col-span-7 lg:border-b-0 lg:border-r space-y-4">
              <div className="grid grid-cols-4 gap-2.5">
                {[
                  { label: "Active SOS", val: "3", color: "text-[#FF4D5A]" },
                  { label: "Pending Ack", val: ackIds.includes("SOS-2093") ? "0" : "1", color: "text-[#FBBF24]" },
                  { label: "Offline Synced", val: "3", color: "text-[#38BDF8]" },
                  { label: "Avg Ack SLA", val: "1.9m", color: "text-[#34D399]" },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-[#253244] bg-[#07090D] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[#64748B]">{kpi.label}</p>
                    <p className={`mt-1 font-mono text-lg font-bold ${kpi.color}`}>{kpi.val}</p>
                  </div>
                ))}
              </div>

              {/* Stylized Interactive Corridor Map */}
              <div className="relative h-64 overflow-hidden rounded-2xl border border-[#253244] bg-[#07090D]">
                <div className="absolute inset-0 bg-tech-grid opacity-45" />
                <svg viewBox="0 0 600 260" className="relative z-10 h-full w-full">
                  <path
                    d="M 50 200 Q 190 140 310 155 T 550 75"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                    strokeOpacity="0.6"
                  />
                  <path
                    d="M 70 85 Q 240 120 390 190 T 530 215"
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                    strokeOpacity="0.55"
                  />
                  {/* Clickable incident markers */}
                  {[
                    { id: "SOS-2094", x: 185, y: 155, critical: true },
                    { id: "SOS-2093", x: 350, y: 145, critical: true },
                    { id: "INC-2092", x: 485, y: 92, critical: false },
                  ].map((m) => (
                    <g
                      key={m.id}
                      transform={`translate(${m.x}, ${m.y})`}
                      onClick={() => setSelectedId(m.id)}
                      className="cursor-pointer"
                    >
                      <circle
                        r={selectedId === m.id ? 20 : 12}
                        fill={m.critical ? "#E63946" : "#FBBF24"}
                        fillOpacity="0.22"
                      />
                      <circle
                        r="6.5"
                        fill={m.critical ? "#FF4D5A" : "#FBBF24"}
                        stroke="#F8FAFC"
                        strokeWidth={selectedId === m.id ? 2 : 1}
                      />
                      <text y="-14" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontFamily="monospace">
                        {m.id}
                      </text>
                    </g>
                  ))}
                </svg>
                <div className="absolute bottom-3 left-3 z-20 rounded-lg border border-[#253244] bg-[#0B1018]/90 px-2.5 py-1 text-[11px] font-mono text-[#A1AAB8]">
                  Click any marker or row to inspect dispatch timeline
                </div>
              </div>

              {/* Mini Incident Table */}
              <div className="overflow-x-auto rounded-xl border border-[#253244] bg-[#07090D]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#253244] text-[10px] uppercase text-[#64748B]">
                    <tr>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2">Bus / Route</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#253244]/60">
                    {DEMO_INCIDENTS.map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId(row.id)}
                        className={`cursor-pointer transition ${
                          selectedId === row.id ? "bg-[#182231]" : "hover:bg-[#111824]"
                        }`}
                      >
                        <td className="px-3 py-2 font-mono font-semibold text-[#F8FAFC]">{row.id}</td>
                        <td className="px-3 py-2 text-[#A1AAB8]">{row.category}</td>
                        <td className="px-3 py-2 font-mono text-[#38BDF8]">
                          {row.bus} · {row.route}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge
                            tone={
                              ackIds.includes(row.id)
                                ? "cyan"
                                : "red"
                            }
                          >
                            {ackIds.includes(row.id) && row.status === "SUBMITTED"
                              ? "ACKNOWLEDGED"
                              : row.status}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Selected Incident Detail & Operator Action */}
            <div className="p-5 lg:col-span-5 flex flex-col justify-between space-y-5 bg-[#111824]/40">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#F8FAFC]">{selected.id}</span>
                  <StatusBadge tone={selected.severity === "CRITICAL" ? "red" : "amber"}>
                    {selected.severity}
                  </StatusBadge>
                </div>

                <div>
                  <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
                    {selected.category}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#A1AAB8]">
                    <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" />
                    {selected.location} · {selected.bus} ({selected.route})
                  </p>
                </div>

                {selected.offlineSynced && (
                  <div className="rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-2 text-xs text-[#38BDF8]">
                    Captured offline in dead zone &amp; synchronized automatically.
                  </div>
                )}

                <div className="space-y-2 border-t border-[#253244] pt-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                    RESPONSE TIMELINE
                  </p>
                  {selected.timeline.map((line) => (
                    <div
                      key={line}
                      className="flex items-start gap-2 rounded-lg border border-[#253244]/70 bg-[#07090D] p-2.5 text-xs text-[#A1AAB8]"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                      <span>{line}</span>
                    </div>
                  ))}
                  {isAcked && selected.id === "SOS-2093" && (
                    <div className="flex items-start gap-2 rounded-lg border border-[#34D399]/40 bg-[#34D399]/10 p-2.5 text-xs text-[#34D399]">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>Demo Action: Operator acknowledged alert just now.</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#253244] pt-4">
                {!isAcked && (
                  <button
                    onClick={() => setAckIds((prev) => [...prev, selected.id])}
                    className="flex-1 rounded-xl bg-[#E63946] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#FF4D5A] transition"
                  >
                    <ShieldAlert className="mr-1 inline h-3.5 w-3.5" />
                    Simulate Acknowledge
                  </button>
                )}
                <Link
                  href="/control-room"
                  className="flex-1 rounded-xl border border-[#253244] bg-[#182231] px-4 py-2.5 text-center text-xs font-semibold text-[#F8FAFC] hover:border-[#38BDF8]/50"
                >
                  Open Full Command Center
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

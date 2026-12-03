"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Bus,
  Clock,
  CloudOff,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

const FEATURES = [
  {
    id: "sos",
    title: "One-Tap SOS",
    group: "Passenger",
    icon: ShieldAlert,
    headline: "Instant emergency activation under pressure.",
    description:
      "Large ergonomic SOS trigger with 8 emergency categories, 3-second accidental cancellation guard, and optional silent/anonymous reporting.",
    metrics: ["< 1s Local Capture", "Accidental Cancel Guard", "Anonymous Mode"],
    href: "/passenger",
  },
  {
    id: "offline",
    title: "Offline Reporting",
    group: "Resilience",
    icon: CloudOff,
    headline: "Full incident capture inside dead zones.",
    description:
      "IndexedDB persistence saves GPS, bus metadata, severity, and attachments directly on the device when cellular connectivity drops.",
    metrics: ["IndexedDB Storage", "PWA Offline Shell", "Zero Data Loss"],
    href: "/diagnostics",
  },
  {
    id: "sync",
    title: "Automatic Synchronization",
    group: "Resilience",
    icon: RefreshCw,
    headline: "Exponential backoff & idempotency protection.",
    description:
      "Automatically drains queued reports on reconnection with exponential backoff retries and server-side idempotency keys preventing duplicates.",
    metrics: ["5x Backoff Retries", "Idempotency Keys", "Queue Persistence"],
    href: "/diagnostics",
  },
  {
    id: "monitoring",
    title: "Live Incident Monitoring",
    group: "Operations",
    icon: Radio,
    headline: "Real-time Command Center situational awareness.",
    description:
      "Operators view incoming SOS alerts immediately via Socket.IO or SSE streams without refreshing the browser.",
    metrics: ["Live Map Markers", "Severity Triage", "SSE + Socket.IO"],
    href: "/control-room",
  },
  {
    id: "routes",
    title: "Route Safety Monitoring",
    group: "Operations",
    icon: MapPin,
    headline: "Dead-zone risk profiling per transit corridor.",
    description:
      "Track stops, route polylines, and historical incident hotspots to proactively protect high-risk corridors.",
    metrics: ["Stop Risk Levels", "Geo Polylines", "Fleet Tracking"],
    href: "/control-room",
  },
  {
    id: "diagnostics",
    title: "Connectivity Diagnostics",
    group: "Resilience",
    icon: Activity,
    headline: "Transparent network & sync telemetry.",
    description:
      "Inspect real browser online state, sync latency, retry counts, and simulate offline/timeout failures safely.",
    metrics: ["Sync Latency Logs", "Failure Simulator", "Honest State Labels"],
    href: "/diagnostics",
  },
  {
    id: "timeline",
    title: "Incident Timeline",
    group: "Operations",
    icon: Clock,
    headline: "Immutable lifecycle audit from trigger to closure.",
    description:
      "Every status transition, operator acknowledgement, internal note, and dispatch assignment is timestamped.",
    metrics: ["Audit History", "Internal Ops Notes", "SLA Tracking"],
    href: "/control-room",
  },
  {
    id: "notifications",
    title: "Real-Time Notifications",
    group: "Platform",
    icon: Bell,
    headline: "In-app alerts & configurable dispatch channels.",
    description:
      "Instant notifications for SOS acknowledgements, escalations, and sync recovery, with clearly labeled simulated SMS/email fallbacks.",
    metrics: ["Unread Counter", "Ack Updates", "Fallback Transparency"],
    href: "/passenger",
  },
  {
    id: "passenger",
    title: "Passenger Safety",
    group: "Passenger",
    icon: UserCheck,
    headline: "Mobile-first commuter companion.",
    description:
      "Emergency contacts, active bus/route context, privacy toggles, and real-time report tracking in one focused mobile UI.",
    metrics: ["Emergency Contacts", "Privacy Controls", "Report History"],
    href: "/passenger",
  },
  {
    id: "driver",
    title: "Driver Reporting",
    group: "Fleet",
    icon: Bus,
    headline: "Dedicated cab console for vehicle operators.",
    description:
      "Drivers switch bus status (On Route, Delayed, Breakdown, Emergency), view route stops, and escalate onboard incidents.",
    metrics: ["6 Bus States", "Silent Alerts", "Control Room Link"],
    href: "/driver",
  },
  {
    id: "control",
    title: "Control Room",
    group: "Operations",
    icon: ShieldAlert,
    headline: "Professional emergency dispatch & escalation.",
    description:
      "Acknowledge, assign response units, escalate priority, export CSVs, and coordinate across active buses.",
    metrics: ["RBAC Secured", "CSV Exports", "Leaflet Dark Map"],
    href: "/control-room",
  },
  {
    id: "analytics",
    title: "Analytics",
    group: "Platform",
    icon: BarChart3,
    headline: "Actionable safety & resilience intelligence.",
    description:
      "Aggregate incident categories, acknowledgement SLAs, offline capture ratios, and corridor hotspots.",
    metrics: ["Date Filters", "Hotspot Ranking", "Sync Success %"],
    href: "/admin",
  },
];

export function FeatureExplorerSection() {
  const [selectedId, setSelectedId] = useState(FEATURES[0].id);
  const current = FEATURES.find((f) => f.id === selectedId) ?? FEATURES[0];
  const Icon = current.icon;

  return (
    <section id="features" className="relative border-t border-[#253244]/70 bg-[#07090D] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <StatusBadge tone="cyan">Platform Capabilities</StatusBadge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
            Engineered for <span className="text-[#38BDF8]">Every Second of the Journey.</span>
          </h2>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 items-start">
          {/* Interactive Tab Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 lg:col-span-5">
            {FEATURES.map((feat) => {
              const FIcon = feat.icon;
              const active = feat.id === selectedId;
              return (
                <button
                  key={feat.id}
                  onClick={() => setSelectedId(feat.id)}
                  className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition-all ${
                    active
                      ? "border-[#38BDF8] bg-[#182231] text-[#F8FAFC] shadow-lg shadow-[#38BDF8]/10"
                      : "border-[#253244] bg-[#0B1018] text-[#A1AAB8] hover:border-[#38BDF8]/40 hover:text-[#F8FAFC]"
                  }`}
                >
                  <FIcon className={`h-4 w-4 shrink-0 ${active ? "text-[#38BDF8]" : "text-[#64748B]"}`} />
                  <span className="truncate text-xs font-semibold">{feat.title}</span>
                </button>
              );
            })}
          </div>

          {/* Asymmetric Large Interactive Preview Stage */}
          <div className="glass-panel rounded-3xl p-8 lg:col-span-7 space-y-6">
            <div className="flex items-center justify-between">
              <StatusBadge tone="cyan">{current.group}</StatusBadge>
              <span className="font-mono text-xs text-[#64748B]">CAPABILITY // {current.id.toUpperCase()}</span>
            </div>

            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]">
                <Icon className="h-7 w-7" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
                  {current.title}
                </h3>
                <p className="mt-1 text-base font-medium text-[#38BDF8]">{current.headline}</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#A1AAB8] sm:text-base">
              {current.description}
            </p>

            <div className="grid gap-3 sm:grid-cols-3 pt-2">
              {current.metrics.map((m) => (
                <div
                  key={m}
                  className="rounded-2xl border border-[#253244] bg-[#07090D] p-3.5 text-center font-mono text-xs text-[#F8FAFC]"
                >
                  {m}
                </div>
              ))}
            </div>

            <div className="pt-2">
              <Link
                href={current.href}
                className="inline-flex items-center gap-2 rounded-xl bg-[#182231] border border-[#38BDF8]/40 px-5 py-2.5 text-xs font-semibold text-[#F8FAFC] hover:bg-[#38BDF8] hover:text-[#07090D] transition"
              >
                Launch {current.title} Workspace <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

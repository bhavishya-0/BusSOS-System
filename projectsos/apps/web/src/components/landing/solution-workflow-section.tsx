"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  MapPin,
  Radio,
  Send,
  ShieldAlert,
  User,
  UserCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

const STAGES = [
  {
    key: "passenger",
    label: "Passenger",
    icon: User,
    summary: "Commuter onboard experiences or witnesses a safety threat.",
    detail: "Works from mobile browser or installed BusSOS PWA without heavy forms.",
  },
  {
    key: "sos",
    label: "SOS Activated",
    icon: ShieldAlert,
    summary: "One-tap trigger arms emergency payload with accidental-cancel protection.",
    detail: "3-second safety window prevents pocket dials while keeping genuine SOS instantaneous.",
  },
  {
    key: "gps",
    label: "Location Captured",
    icon: MapPin,
    summary: "Captures GPS coordinates, accuracy, bus ID, and route corridor.",
    detail: "Privacy-first: allows reporting even when GPS permission is denied or unavailable.",
  },
  {
    key: "submitted",
    label: "Incident Submitted",
    icon: Send,
    summary: "Transmitted via TLS API or persisted offline in IndexedDB queue.",
    detail: "Stamped with a unique idempotencyKey so retries never create duplicate alerts.",
  },
  {
    key: "notified",
    label: "Control Room Notified",
    icon: Radio,
    summary: "Operators receive real-time alert via Socket.IO or SSE stream.",
    detail: "Critical SOS triggers priority audio/visual indicators on the live corridor map.",
  },
  {
    key: "assigned",
    label: "Response Assigned",
    icon: UserCheck,
    summary: "Operator acknowledges, assigns response unit, and coordinates driver.",
    detail: "Every action writes an immutable timeline entry and security audit log.",
  },
  {
    key: "resolved",
    label: "Incident Resolved",
    icon: CheckCircle2,
    summary: "Scene verified safe, metrics recorded, and passenger notified.",
    detail: "Feeds response-time analytics and route safety hotspot intelligence.",
  },
];

export function SolutionWorkflowSection() {
  const [selectedIdx, setSelectedIdx] = useState(1);
  const activeStage = STAGES[selectedIdx];

  return (
    <section id="platform" className="relative border-t border-[#253244]/70 bg-[#07090D] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <StatusBadge tone="cyan">End-to-End Architecture</StatusBadge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
            One Tap. <span className="text-[#38BDF8]">A Connected Response.</span>
          </h2>
          <p className="mt-4 text-base text-[#A1AAB8]">
            Select any stage in the BusSOS response pipeline to inspect how passenger alerts reach
            command center operators.
          </p>
        </div>

        {/* Interactive Pipeline Nodes */}
        <div className="mt-14 relative">
          <div className="hidden lg:block absolute top-8 left-8 right-8 h-0.5 bg-[#253244]" />
          <div
            className="hidden lg:block absolute top-8 left-8 h-0.5 bg-gradient-to-r from-[#E63946] via-[#38BDF8] to-[#34D399] transition-all duration-500"
            style={{ width: `${(selectedIdx / (STAGES.length - 1)) * 92}%` }}
          />

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isSelected = idx === selectedIdx;
              const isPassed = idx <= selectedIdx;
              return (
                <button
                  key={stage.key}
                  onClick={() => setSelectedIdx(idx)}
                  className="group relative flex flex-col items-center text-center focus:outline-none"
                >
                  <div
                    className={`relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border transition-all ${
                      isSelected
                        ? "border-[#38BDF8] bg-[#182231] text-[#38BDF8] scale-105 shadow-xl shadow-[#38BDF8]/15"
                        : isPassed
                        ? "border-[#34D399]/50 bg-[#111824] text-[#34D399]"
                        : "border-[#253244] bg-[#0B1018] text-[#64748B] group-hover:border-[#38BDF8]/40"
                    }`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <span
                    className={`mt-3 text-xs font-semibold ${
                      isSelected ? "text-[#F8FAFC]" : "text-[#A1AAB8]"
                    }`}
                  >
                    {stage.label}
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                    0{idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Stage Inspector */}
        <div className="mt-10 glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <StatusBadge tone="cyan">STAGE 0{selectedIdx + 1}</StatusBadge>
              <span className="text-xs font-mono text-[#64748B] uppercase">{activeStage.key}</span>
            </div>
            <h3 className="font-display text-2xl font-bold text-[#F8FAFC]">{activeStage.label}</h3>
            <p className="text-sm font-medium text-[#38BDF8]">{activeStage.summary}</p>
            <p className="text-sm text-[#A1AAB8]">{activeStage.detail}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
              disabled={selectedIdx === 0}
              className="rounded-xl border border-[#253244] bg-[#111824] px-4 py-2 text-xs font-medium text-[#F8FAFC] disabled:opacity-40 hover:border-[#38BDF8]/50"
            >
              Previous
            </button>
            <button
              onClick={() => setSelectedIdx((i) => (i + 1) % STAGES.length)}
              className="rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#07090D] hover:bg-[#7DD3FC]"
            >
              Next Stage
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import React, { useState } from "react";
import { Bus, Map, Radio, ShieldCheck, User, Users } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

const NODES = [
  {
    id: "passenger",
    label: "Passenger",
    role: "Alert Originator",
    icon: User,
    x: 16,
    y: 50,
    color: "#FF4D5A",
    description:
      "Triggers 1-tap Quick SOS or detailed incident reports with optional anonymous privacy mode and automatic offline IndexedDB buffering.",
  },
  {
    id: "bus",
    label: "Bus Unit",
    role: "Connected Vehicle",
    icon: Bus,
    x: 38,
    y: 20,
    color: "#38BDF8",
    description:
      "Streams vehicle ID, GPS coordinates, operational status (On Route, Delayed, Breakdown, Emergency), and passenger capacity.",
  },
  {
    id: "driver",
    label: "Driver",
    role: "Onboard Operator",
    icon: Users,
    x: 38,
    y: 80,
    color: "#FBBF24",
    description:
      "Receives silent cabin alerts, updates bus emergency status, and maintains direct priority communication with dispatch.",
  },
  {
    id: "route",
    label: "Route Corridor",
    role: "Spatial Context",
    icon: Map,
    x: 62,
    y: 20,
    color: "#38BDF8",
    description:
      "Maps stops, polyline paths, and known dead-zone tunnels so dispatchers anticipate connectivity gaps before they occur.",
  },
  {
    id: "control",
    label: "Control Room",
    role: "Central Command",
    icon: Radio,
    x: 62,
    y: 80,
    color: "#E63946",
    description:
      "Centralized EOC console managing live maps, incident queues, acknowledgements, escalations, and immutable audit logs.",
  },
  {
    id: "response",
    label: "Response Team",
    role: "Field Dispatch",
    icon: ShieldCheck,
    x: 85,
    y: 50,
    color: "#34D399",
    description:
      "Rapid transit safety units, medical teams, or security patrols dispatched to the exact bus stop or live GPS intercept point.",
  },
];

export function EcosystemNetworkSection() {
  const [selectedId, setSelectedId] = useState("passenger");
  const selected = NODES.find((n) => n.id === selectedId) ?? NODES[0];
  const SelectedIcon = selected.icon;

  return (
    <section className="relative border-t border-[#253244]/70 bg-[#07090D] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <StatusBadge tone="cyan">Connected Architecture</StatusBadge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
            A Connected Network <span className="text-[#38BDF8]">of Safety.</span>
          </h2>
          <p className="mt-3 text-sm text-[#A1AAB8] sm:text-base">
            Select any entity in the BusSOS ecosystem to inspect its real-time role and telemetry
            responsibilities.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 items-center">
          {/* Interactive Network Diagram */}
          <div className="glass-panel relative h-[360px] overflow-hidden rounded-3xl p-4 lg:col-span-7">
            <div className="absolute inset-0 bg-tech-grid opacity-35" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              {[
                [NODES[0], NODES[1]],
                [NODES[0], NODES[2]],
                [NODES[1], NODES[3]],
                [NODES[2], NODES[4]],
                [NODES[1], NODES[4]],
                [NODES[3], NODES[5]],
                [NODES[4], NODES[5]],
              ].map(([a, b], i) => (
                <line
                  key={i}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={a.id === selectedId || b.id === selectedId ? "#38BDF8" : "#253244"}
                  strokeWidth={a.id === selectedId || b.id === selectedId ? "0.6" : "0.35"}
                  strokeDasharray="1.5 1.5"
                />
              ))}
            </svg>

            {NODES.map((node) => {
              const Icon = node.icon;
              const active = node.id === selectedId;
              return (
                <button
                  key={node.id}
                  onClick={() => setSelectedId(node.id)}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-2.5 transition-all ${
                    active
                      ? "z-20 scale-110 border-[#38BDF8] bg-[#182231] shadow-xl shadow-[#38BDF8]/20"
                      : "z-10 border-[#253244] bg-[#111824]/90 hover:border-[#38BDF8]/50"
                  }`}
                >
                  <Icon className="h-5 w-5" style={{ color: node.color }} />
                  <span className="text-[11px] font-semibold text-[#F8FAFC] whitespace-nowrap">
                    {node.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Detail Panel */}
          <div className="glass-panel rounded-3xl p-7 lg:col-span-5 space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#253244] bg-[#0B1018]">
                <SelectedIcon className="h-6 w-6" style={{ color: selected.color }} />
              </div>
              <div>
                <p className="font-mono text-xs uppercase text-[#64748B]">{selected.role}</p>
                <h3 className="font-display text-2xl font-bold text-[#F8FAFC]">{selected.label}</h3>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#A1AAB8]">{selected.description}</p>

            <div className="flex flex-wrap gap-2 pt-2">
              {NODES.map((n) => (
                <button
                  key={n.id}
                  onClick={() => setSelectedId(n.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    n.id === selectedId
                      ? "bg-[#38BDF8] text-[#07090D]"
                      : "border border-[#253244] bg-[#0B1018] text-[#A1AAB8] hover:text-[#F8FAFC]"
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

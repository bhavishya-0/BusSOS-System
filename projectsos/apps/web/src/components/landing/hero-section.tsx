"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, MapPin, Radio, ShieldAlert, Wifi } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

const ROUTE_WAYPOINTS = [
  { x: 64, y: 270, label: "Civic Hub" },
  { x: 165, y: 205, label: "Market St" },
  { x: 265, y: 175, label: "Tunnel Zone" },
  { x: 375, y: 118, label: "Pier 4" },
  { x: 468, y: 74, label: "Harbor Terminal" },
];

export function HeroSection() {
  const [busProgress, setBusProgress] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setBusProgress((p) => (p + 0.6) % 100);
    }, 60);
    return () => clearInterval(id);
  }, []);

  // Interpolate along waypoint polyline
  const segCount = ROUTE_WAYPOINTS.length - 1;
  const scaled = (busProgress / 100) * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const t = scaled - idx;
  const p0 = ROUTE_WAYPOINTS[idx];
  const p1 = ROUTE_WAYPOINTS[idx + 1];
  const busX = p0.x + (p1.x - p0.x) * t;
  const busY = p0.y + (p1.y - p0.y) * t;
  const inTunnelDeadZone = busX > 225 && busX < 310;

  return (
    <section
      id="home"
      className="relative min-h-screen overflow-hidden pt-24 pb-16 flex flex-col justify-center"
    >
      {/* Atmospheric layers */}
      <div className="pointer-events-none absolute inset-0 bg-tech-grid opacity-45" />
      <div className="pointer-events-none absolute -top-40 left-1/4 h-[520px] w-[520px] rounded-full bg-[#38BDF8]/10 blur-[140px]" />
      <div className="pointer-events-none absolute bottom-0 right-1/5 h-[440px] w-[440px] rounded-full bg-[#E63946]/10 blur-[140px]" />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Copy */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="cyan" pulse>
              Offline-First Transport Safety
            </StatusBadge>
            <StatusBadge tone="neutral">v2.4 Telemetry Engine</StatusBadge>
          </div>

          <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-[#F8FAFC] sm:text-6xl">
            Every Journey
            <br />
            <span className="bg-gradient-to-r from-[#F8FAFC] via-[#38BDF8] to-[#F8FAFC] bg-clip-text text-transparent">
              Deserves a Safer
            </span>
            <br />
            Way Home.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[#A1AAB8] sm:text-lg">
            Connecting passengers, buses, and emergency response teams through a smarter,
            connectivity-resilient safety platform. Capture SOS alerts in zero-signal tunnels and
            synchronize reliably the instant connectivity returns.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-[#E63946] px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-[#E63946]/25 hover:bg-[#FF4D5A] transition"
            >
              Explore BusSOS <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#sos-demo"
              className="inline-flex items-center gap-2 rounded-xl border border-[#253244] bg-[#111824]/90 px-6 py-3.5 text-sm font-semibold text-[#F8FAFC] hover:border-[#38BDF8]/60 hover:bg-[#182231] transition"
            >
              <ShieldAlert className="h-4 w-4 text-[#FF4D5A]" /> Experience SOS Demo
            </a>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-[#253244]/80 pt-6">
            <div>
              <p className="font-mono text-xl font-bold text-[#F8FAFC]">1-Tap</p>
              <p className="text-xs text-[#64748B]">Emergency Trigger</p>
            </div>
            <div>
              <p className="font-mono text-xl font-bold text-[#38BDF8]">100%</p>
              <p className="text-xs text-[#64748B]">IndexedDB Offline Queue</p>
            </div>
            <div>
              <p className="font-mono text-xl font-bold text-[#34D399]">Idempotent</p>
              <p className="text-xs text-[#64748B]">Zero-Duplicate Sync</p>
            </div>
          </div>
        </motion.div>

        {/* Right Interactive Telemetry Map Visualization */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.12 }}
          className="lg:col-span-6"
        >
          <div className="glass-panel relative overflow-hidden rounded-3xl p-5 shadow-2xl">
            {/* Top Telemetry Header */}
            <div className="mb-4 flex items-center justify-between border-b border-[#253244]/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#34D399] animate-pulse" />
                <span className="font-mono text-xs uppercase tracking-wider text-[#A1AAB8]">
                  CORRIDOR R-104 // LIVE DEMO TELEMETRY
                </span>
              </div>
              <StatusBadge tone={inTunnelDeadZone ? "amber" : "cyan"} pulse>
                <Wifi className="h-3 w-3" />
                {inTunnelDeadZone ? "DEAD ZONE BUFFER" : "LINK NOMINAL"}
              </StatusBadge>
            </div>

            {/* Stylized Dark Radar Corridor */}
            <div className="relative h-[340px] w-full overflow-hidden rounded-2xl border border-[#253244] bg-[#07090D]">
              <div className="absolute inset-0 bg-tech-grid opacity-50" />

              {/* Dead zone highlight band */}
              <div
                className="absolute inset-y-0 left-[42%] w-[18%] border-x border-dashed border-[#FBBF24]/30 bg-[#FBBF24]/[0.05]"
                aria-hidden="true"
              >
                <span className="absolute top-2 left-2 font-mono text-[9px] uppercase tracking-widest text-[#FBBF24]">
                  Dead Zone
                </span>
              </div>

              <svg viewBox="0 0 530 340" className="relative z-10 h-full w-full">
                {/* Glow path */}
                <polyline
                  points={ROUTE_WAYPOINTS.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill="none"
                  stroke="#38BDF8"
                  strokeOpacity="0.22"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Main route line */}
                <polyline
                  points={ROUTE_WAYPOINTS.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Stops */}
                {ROUTE_WAYPOINTS.map((pt, i) => (
                  <g key={pt.label}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={i === 2 ? 7 : 5}
                      fill={i === 2 ? "#FBBF24" : "#111824"}
                      stroke={i === 2 ? "#FBBF24" : "#38BDF8"}
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={pt.y + 18}
                      textAnchor="middle"
                      fill="#A1AAB8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}

                {/* Floating Incident Marker */}
                <g transform="translate(165, 205)">
                  <circle r="18" fill="#E63946" fillOpacity="0.18">
                    <animate attributeName="r" values="10;22;10" dur="2.2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.6;0;0.6" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                  <circle r="5.5" fill="#FF4D5A" stroke="#07090D" strokeWidth="1.5" />
                </g>

                {/* Moving Bus Node */}
                <g transform={`translate(${busX}, ${busY})`}>
                  <circle
                    r="16"
                    fill={inTunnelDeadZone ? "#FBBF24" : "#38BDF8"}
                    fillOpacity="0.2"
                  />
                  <rect
                    x="-11"
                    y="-11"
                    width="22"
                    height="22"
                    rx="6"
                    fill="#182231"
                    stroke={inTunnelDeadZone ? "#FBBF24" : "#38BDF8"}
                    strokeWidth="2"
                  />
                  <circle cx="0" cy="0" r="3.5" fill={inTunnelDeadZone ? "#FBBF24" : "#34D399"} />
                </g>
              </svg>

              {/* Floating Floating HUD Cards */}
              <div className="absolute left-3 top-3 z-20 rounded-xl border border-[#253244] bg-[#0B1018]/90 px-3 py-2 backdrop-blur-md">
                <p className="font-mono text-[10px] text-[#64748B]">ACTIVE UNIT</p>
                <p className="font-mono text-xs font-semibold text-[#F8FAFC]">
                  BUS-402 · 38 km/h
                </p>
              </div>

              <div className="absolute bottom-3 right-3 z-20 rounded-xl border border-[#E63946]/40 bg-[#111824]/95 px-3 py-2 backdrop-blur-md">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FF4D5A]">
                  <Radio className="h-3.5 w-3.5 animate-pulse" />
                  <span>SOS-2092 · Acknowledged</span>
                </div>
                <p className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-[#A1AAB8]">
                  <MapPin className="h-3 w-3 text-[#38BDF8]" /> Market &amp; 5th Plaza
                </p>
              </div>
            </div>

            {/* Bottom status bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1AAB8]">
              <span>Simulated live telemetry preview (Demo Mode)</span>
              <span className="font-mono text-[#38BDF8]">
                {inTunnelDeadZone
                  ? "Local Queue Armed (IndexedDB)"
                  : "Telemetry Synced · 24ms RTT"}
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Scroll indicator */}
      <a
        href="#problem"
        className="mx-auto mt-10 flex flex-col items-center gap-1 text-xs text-[#64748B] hover:text-[#38BDF8] transition"
      >
        <span>Scroll to explore</span>
        <ArrowDown className="h-4 w-4 animate-bounce" />
      </a>
    </section>
  );
}

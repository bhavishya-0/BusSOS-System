"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, CloudOff, Database, RadioTower, SignalZero } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

const STORY_STEPS = [
  {
    id: 0,
    title: "1. Entering Network Dead Zone",
    subtitle: "Tunnel / Rural Transit Corridor",
    signal: 0,
    description:
      "Public buses routinely pass through underground tunnels, underpasses, and outer-valley dead zones where cellular data drops completely.",
    status: "CARRIER LOST",
    tone: "amber" as const,
  },
  {
    id: 1,
    title: "2. Conventional Apps Fail Silently",
    subtitle: "HTTP Timeout & Lost Request",
    signal: 0,
    description:
      "Standard safety apps spin indefinitely or fail with a network error—leaving passengers stranded without confirmation during critical seconds.",
    status: "REQUEST FAILED",
    tone: "red" as const,
  },
  {
    id: 2,
    title: "3. BusSOS Captures Locally",
    subtitle: "Immediate IndexedDB Persistence",
    signal: 1,
    description:
      "BusSOS locks GPS coordinates, vehicle ID, and idempotency key inside local device storage instantly—showing an honest 'Saved on Device' state.",
    status: "SAVED ON DEVICE",
    tone: "amber" as const,
  },
  {
    id: 3,
    title: "4. Automatic Recovery & Dispatch",
    subtitle: "Zero-Duplicate Control Room Sync",
    signal: 4,
    description:
      "The moment signal returns, BusSOS replays the queued alert with exponential backoff, deduplicates via idempotency keys, and notifies operators.",
    status: "ACKNOWLEDGED",
    tone: "green" as const,
  },
];

export function ProblemSection() {
  const [activeStep, setActiveStep] = useState(0);
  const current = STORY_STEPS[activeStep];

  return (
    <section id="problem" className="relative border-t border-[#253244]/70 bg-[#0B1018] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          className="max-w-3xl"
        >
          <StatusBadge tone="red">The Connectivity Gap</StatusBadge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
            When Connectivity Fails,
            <span className="text-[#FF4D5A]"> Safety Shouldn&apos;t.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#A1AAB8] sm:text-lg">
            Dead zones, delayed emergency reporting, and fragmented visibility turn minor transit
            incidents into crises. Explore how BusSOS bridges the gap when networks disappear.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 items-center">
          {/* Interactive Story Timeline Controls */}
          <div className="space-y-3 lg:col-span-5">
            {STORY_STEPS.map((step) => {
              const selected = step.id === activeStep;
              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStep(step.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    selected
                      ? "border-[#38BDF8]/60 bg-[#182231] shadow-lg shadow-[#38BDF8]/5"
                      : "border-[#253244] bg-[#111824]/60 hover:border-[#38BDF8]/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#F8FAFC]">
                      {step.title}
                    </span>
                    <StatusBadge tone={step.tone}>{step.status}</StatusBadge>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">{step.subtitle}</p>
                  {selected && (
                    <p className="mt-2.5 text-sm leading-relaxed text-[#A1AAB8]">
                      {step.description}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Interactive Dead-Zone Storytelling Stage */}
          <div className="glass-panel relative overflow-hidden rounded-3xl p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#253244] pb-4">
              <div>
                <p className="font-mono text-xs text-[#64748B]">ROUTE CORRIDOR SIMULATION</p>
                <p className="text-sm font-semibold text-[#F8FAFC]">{current.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((bar) => (
                  <span
                    key={bar}
                    className={`w-1.5 rounded-sm transition-all ${
                      bar <= current.signal
                        ? "bg-[#34D399]"
                        : "bg-[#253244]"
                    }`}
                    style={{ height: `${bar * 4 + 4}px` }}
                  />
                ))}
                <span className="ml-2 font-mono text-xs text-[#A1AAB8]">
                  {current.signal === 0 ? "0%" : current.signal === 1 ? "WEAK" : "100%"}
                </span>
              </div>
            </div>

            {/* Visual Stage */}
            <div className="relative mt-6 flex h-72 flex-col justify-between overflow-hidden rounded-2xl border border-[#253244] bg-[#07090D] p-6">
              <div className="absolute inset-0 bg-tech-grid opacity-35" />

              {/* Tunnel Zone Overlay */}
              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-2 rounded-xl border border-[#253244] bg-[#111824] px-3 py-2 text-xs">
                  <RadioTower className={current.signal > 1 ? "h-4 w-4 text-[#38BDF8]" : "h-4 w-4 text-[#64748B]"} />
                  <span>Cell Tower A</span>
                </div>

                <div className="flex-1 mx-4 h-0.5 bg-[#253244] relative overflow-hidden">
                  {current.signal >= 3 && (
                    <motion.div
                      initial={{ x: "-100%" }}
                      animate={{ x: "100%" }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                      className="h-full w-1/2 bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent"
                    />
                  )}
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-[#253244] bg-[#111824] px-3 py-2 text-xs">
                  {current.signal === 0 ? (
                    <SignalZero className="h-4 w-4 text-[#FF4D5A]" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
                  )}
                  <span>Command Center</span>
                </div>
              </div>

              {/* Center Bus & Action */}
              <div className="relative z-10 my-auto flex flex-col items-center text-center">
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-2xl border ${
                    activeStep === 1
                      ? "border-[#FF4D5A] bg-[#E63946]/15 text-[#FF4D5A]"
                      : activeStep === 2
                      ? "border-[#FBBF24] bg-[#FBBF24]/15 text-[#FBBF24]"
                      : activeStep === 3
                      ? "border-[#34D399] bg-[#34D399]/15 text-[#34D399]"
                      : "border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]"
                  }`}
                >
                  {activeStep === 0 && <CloudOff className="h-8 w-8" />}
                  {activeStep === 1 && <AlertTriangle className="h-8 w-8" />}
                  {activeStep === 2 && <Database className="h-8 w-8" />}
                  {activeStep === 3 && <CheckCircle2 className="h-8 w-8" />}
                </div>
                <p className="mt-3 font-display text-lg font-bold text-[#F8FAFC]">
                  {current.status}
                </p>
                <p className="mt-1 max-w-md text-xs text-[#A1AAB8]">{current.description}</p>
              </div>

              <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                <span>STEP {activeStep + 1} / 4</span>
                <button
                  onClick={() => setActiveStep((s) => (s + 1) % STORY_STEPS.length)}
                  className="text-[#38BDF8] hover:underline"
                >
                  Next Stage →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

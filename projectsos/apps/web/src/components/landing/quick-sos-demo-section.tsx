"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Play, RotateCcw, ShieldAlert, Volume2, VolumeX } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

const DEMO_STEPS = [
  { label: "SOS Activation", detail: "Passenger tapped Quick SOS on Route R-104 (BUS-402)." },
  { label: "Location Detection", detail: "GPS locked: 37.7868° N, 122.4052° W (±12m accuracy)." },
  { label: "Incident Creation", detail: "Payload stamped with idempotency key idem-demo-9401." },
  { label: "Submission", detail: "Encrypted POST /api/incidents transmitted over TLS." },
  { label: "Control Room Notification", detail: "Command center console alerted via real-time stream." },
  { label: "Operator Acknowledgement", detail: "Cmdr. Aris Thorne acknowledged SOS within 1.8s." },
  { label: "Response Assignment", detail: "Metro Rapid Unit Bravo-2 dispatched to Market & 5th." },
  { label: "Incident Resolution", detail: "Patrol confirmed passenger safety and closed emergency." },
];

export function QuickSosDemoSection() {
  const [running, setRunning] = useState(false);
  const [stepIndex, setStepIndex] = useState(-1);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const playOptionalTone = (freq: number) => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {
      // ignore audio restrictions
    }
  };

  const startSimulation = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRunning(true);
    setStepIndex(0);
    playOptionalTone(520);

    timerRef.current = setInterval(() => {
      setStepIndex((prev) => {
        const next = prev + 1;
        if (next >= DEMO_STEPS.length) {
          if (timerRef.current) clearInterval(timerRef.current);
          setRunning(false);
          playOptionalTone(760);
          return DEMO_STEPS.length - 1;
        }
        playOptionalTone(580 + next * 25);
        return next;
      });
    }, 850);
  };

  const resetSimulation = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRunning(false);
    setStepIndex(-1);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <section id="sos-demo" className="relative border-t border-[#253244]/70 bg-[#0B1018] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <StatusBadge tone="amber" pulse>
              Interactive Simulation · No Real Alerts Sent
            </StatusBadge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
              Experience Quick SOS <span className="text-[#FF4D5A]">in Action.</span>
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-[#A1AAB8] sm:text-base">
              Trigger the simulated SOS button below to watch the complete 8-stage telemetry and
              control-room lifecycle unfold in real time.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#253244] bg-[#111824] px-3.5 py-2 text-xs font-medium text-[#A1AAB8] hover:text-[#F8FAFC]"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-[#38BDF8]" /> Audio Chime On
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" /> Audio Muted
                </>
              )}
            </button>
            <button
              onClick={resetSimulation}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#253244] bg-[#111824] px-3.5 py-2 text-xs font-medium text-[#A1AAB8] hover:text-[#F8FAFC]"
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </div>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 items-center">
          {/* SOS Button Pedestal */}
          <div className="glass-panel rounded-3xl p-8 flex flex-col items-center justify-center text-center lg:col-span-5">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#FBBF24]">
              DEMO SANDBOX ONLY
            </p>

            <div className="relative my-8 flex items-center justify-center">
              <span
                className={`absolute h-48 w-48 rounded-full border border-[#E63946]/40 ${
                  running ? "animate-ping" : ""
                }`}
              />
              <span className="absolute h-40 w-40 rounded-full bg-[#E63946]/15 blur-xl" />
              <button
                onClick={startSimulation}
                className="relative flex h-36 w-36 flex-col items-center justify-center rounded-full border-4 border-[#FF4D5A]/70 bg-gradient-to-b from-[#FF4D5A] to-[#B91C1C] text-white shadow-2xl shadow-[#E63946]/40 transition-transform active:scale-95 hover:scale-105"
              >
                <ShieldAlert className="h-10 w-10 mb-1" />
                <span className="font-display text-lg font-bold tracking-wider">
                  {running ? "ACTIVE" : stepIndex >= 0 ? "REPLAY" : "DEMO SOS"}
                </span>
              </button>
            </div>

            <p className="text-sm font-medium text-[#F8FAFC]">
              {stepIndex === -1
                ? "Press Demo SOS to run the 8-step emergency trace"
                : stepIndex === DEMO_STEPS.length - 1 && !running
                ? "Simulation Complete — Incident Resolved"
                : `Stage ${stepIndex + 1} of 8: ${DEMO_STEPS[stepIndex]?.label}`}
            </p>
            <button
              onClick={startSimulation}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#253244] bg-[#182231] px-4 py-2 text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8]/50"
            >
              <Play className="h-3.5 w-3.5" /> {stepIndex >= 0 ? "Replay Trace" : "Start Simulation"}
            </button>
          </div>

          {/* 8-Step Visual Timeline */}
          <div className="glass-panel rounded-3xl p-6 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between border-b border-[#253244] pb-3">
              <span className="font-mono text-xs uppercase text-[#A1AAB8]">
                SIMULATED TELEMETRY TIMELINE
              </span>
              <span className="font-mono text-xs text-[#38BDF8]">
                {stepIndex < 0 ? "0 / 8" : `${stepIndex + 1} / 8`}
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {DEMO_STEPS.map((step, idx) => {
                const completed = stepIndex > idx || (stepIndex === idx && !running && idx === DEMO_STEPS.length - 1);
                const active = stepIndex === idx && running;
                return (
                  <div
                    key={step.label}
                    className={`rounded-2xl border p-3.5 transition-all ${
                      active
                        ? "border-[#FF4D5A] bg-[#E63946]/10"
                        : completed
                        ? "border-[#34D399]/40 bg-[#34D399]/[0.06]"
                        : "border-[#253244]/70 bg-[#07090D]/70 opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#F8FAFC]">
                        0{idx + 1}. {step.label}
                      </span>
                      {completed ? (
                        <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
                      ) : active ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#FF4D5A] animate-ping" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-[#253244]" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#A1AAB8]">{step.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

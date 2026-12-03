"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";

type SimNetwork = "CONNECTED" | "WEAK" | "OFFLINE" | "RESTORED";
type SimDeliveryState =
  | "IDLE"
  | "SAVED_ON_DEVICE"
  | "RETRYING"
  | "SUBMITTED_TO_SERVER"
  | "ACKNOWLEDGED_BY_CONTROL_ROOM";

export function OfflineExperienceSection() {
  const [network, setNetwork] = useState<SimNetwork>("OFFLINE");
  const [simulateRetryFailOnce, setSimulateRetryFailOnce] = useState(true);
  const [deliveryState, setDeliveryState] = useState<SimDeliveryState>("IDLE");
  const [localPayload, setLocalPayload] = useState<{
    id: string;
    idemKey: string;
    category: string;
    createdAt: string;
    retries: number;
  } | null>(null);
  const [syncProgress, setSyncProgress] = useState(0);
  const [logLine, setLogLine] = useState("Switch network modes and create a demo offline report.");

  const createDemoIncident = () => {
    const newItem = {
      id: `loc-${Math.random().toString(36).slice(2, 7)}`,
      idemKey: `idem-${Math.random().toString(36).slice(2, 9)}`,
      category: "Medical Emergency",
      createdAt: new Date().toLocaleTimeString(),
      retries: 0,
    };
    setLocalPayload(newItem);

    if (network === "OFFLINE") {
      setDeliveryState("SAVED_ON_DEVICE");
      setSyncProgress(0);
      setLogLine("Offline detected: Stored in IndexedDB queue. Status: Saved on Device (Waiting for Connection).");
    } else {
      runSyncSequence(newItem);
    }
  };

  const runSyncSequence = (item = localPayload) => {
    if (!item) return;
    setSyncProgress(25);
    setDeliveryState("RETRYING");
    setLogLine("Connection detected: Initiating idempotent sync POST /api/sync/incidents...");

    setTimeout(() => {
      if (simulateRetryFailOnce && item.retries === 0) {
        const retried = { ...item, retries: 1 };
        setLocalPayload(retried);
        setSyncProgress(45);
        setLogLine("Simulated transient packet drop — exponential backoff retry #1 scheduled (2s)...");
        setTimeout(() => {
          setSyncProgress(80);
          setDeliveryState("SUBMITTED_TO_SERVER");
          setLogLine("Retry succeeded! Server persisted incident without duplication.");
          setTimeout(() => {
            setSyncProgress(100);
            setDeliveryState("ACKNOWLEDGED_BY_CONTROL_ROOM");
            setLogLine("Control Room operator acknowledged synced incident.");
          }, 800);
        }, 1100);
      } else {
        setSyncProgress(80);
        setDeliveryState("SUBMITTED_TO_SERVER");
        setLogLine("Submitted to Server with idempotency verification.");
        setTimeout(() => {
          setSyncProgress(100);
          setDeliveryState("ACKNOWLEDGED_BY_CONTROL_ROOM");
          setLogLine("Acknowledged by Control Room.");
        }, 800);
      }
    }, 700);
  };

  const handleNetworkSwitch = (next: SimNetwork) => {
    setNetwork(next);
    if ((next === "CONNECTED" || next === "RESTORED") && localPayload && deliveryState === "SAVED_ON_DEVICE") {
      runSyncSequence(localPayload);
    }
  };

  return (
    <section id="connectivity" className="relative border-t border-[#253244]/70 bg-[#07090D] py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <StatusBadge tone="cyan">Offline-First PWA Engine</StatusBadge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
            Built for the Moments <span className="text-[#38BDF8]">the Network Disappears.</span>
          </h2>
          <p className="mt-4 text-base text-[#A1AAB8]">
            BusSOS never lies about delivery. An offline SOS is honestly marked{" "}
            <strong className="text-[#FBBF24]">Saved on Device</strong> until the server confirms
            receipt and the Control Room acknowledges it.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Controls */}
          <div className="glass-panel rounded-3xl p-6 space-y-6 lg:col-span-5">
            <div>
              <p className="font-mono text-xs uppercase text-[#64748B]">1. Select Simulated Network</p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {(["CONNECTED", "WEAK", "OFFLINE", "RESTORED"] as SimNetwork[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => handleNetworkSwitch(mode)}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      network === mode
                        ? mode === "OFFLINE"
                          ? "border-[#FF4D5A] bg-[#E63946]/15 text-[#FF4D5A]"
                          : mode === "WEAK"
                          ? "border-[#FBBF24] bg-[#FBBF24]/15 text-[#FBBF24]"
                          : "border-[#34D399] bg-[#34D399]/15 text-[#34D399]"
                        : "border-[#253244] bg-[#111824] text-[#A1AAB8] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {mode === "OFFLINE" ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
                    {mode.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between rounded-2xl border border-[#253244] bg-[#0B1018] p-3.5 text-xs text-[#A1AAB8] cursor-pointer">
              <span>Simulate transient sync failure + backoff retry</span>
              <input
                type="checkbox"
                checked={simulateRetryFailOnce}
                onChange={(e) => setSimulateRetryFailOnce(e.target.checked)}
                className="h-4 w-4 accent-[#38BDF8]"
              />
            </label>

            <div className="space-y-2.5">
              <button
                onClick={createDemoIncident}
                className="w-full rounded-xl bg-[#E63946] py-3 text-sm font-semibold text-white hover:bg-[#FF4D5A] transition"
              >
                Create Demo Incident ({network})
              </button>
              {localPayload && deliveryState === "SAVED_ON_DEVICE" && (
                <button
                  onClick={() => handleNetworkSwitch("RESTORED")}
                  className="w-full rounded-xl border border-[#34D399]/50 bg-[#34D399]/10 py-2.5 text-xs font-semibold text-[#34D399] hover:bg-[#34D399]/20 transition"
                >
                  Restore Connection &amp; Auto-Sync Now
                </button>
              )}
            </div>
          </div>

          {/* 3-State Truthful Visualizer */}
          <div className="glass-panel rounded-3xl p-6 lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253244] pb-4">
              <div>
                <p className="font-mono text-xs text-[#64748B]">SYNC STATE MACHINE (DEMO)</p>
                <p className="text-sm font-semibold text-[#F8FAFC]">{logLine}</p>
              </div>
              <StatusBadge
                tone={
                  network === "OFFLINE"
                    ? "red"
                    : network === "WEAK"
                    ? "amber"
                    : "green"
                }
              >
                {network}
              </StatusBadge>
            </div>

            {/* Three Explicit Distinction Cards */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div
                className={`rounded-2xl border p-4 transition ${
                  deliveryState === "SAVED_ON_DEVICE" || deliveryState === "RETRYING"
                    ? "border-[#FBBF24] bg-[#FBBF24]/10"
                    : deliveryState !== "IDLE"
                    ? "border-[#34D399]/40 bg-[#111824]"
                    : "border-[#253244] bg-[#0B1018]"
                }`}
              >
                <Database className="h-5 w-5 text-[#FBBF24]" />
                <p className="mt-2 text-xs font-bold text-[#F8FAFC]">Saved on Device</p>
                <p className="mt-1 text-[11px] text-[#A1AAB8]">
                  {deliveryState === "SAVED_ON_DEVICE"
                    ? "Waiting for Connection"
                    : deliveryState === "IDLE"
                    ? "IndexedDB Ready"
                    : "Cached & Verified"}
                </p>
              </div>

              <div
                className={`rounded-2xl border p-4 transition ${
                  deliveryState === "SUBMITTED_TO_SERVER"
                    ? "border-[#38BDF8] bg-[#38BDF8]/10"
                    : deliveryState === "ACKNOWLEDGED_BY_CONTROL_ROOM"
                    ? "border-[#34D399]/40 bg-[#111824]"
                    : "border-[#253244] bg-[#0B1018] opacity-65"
                }`}
              >
                <Server className="h-5 w-5 text-[#38BDF8]" />
                <p className="mt-2 text-xs font-bold text-[#F8FAFC]">Submitted to Server</p>
                <p className="mt-1 text-[11px] text-[#A1AAB8]">
                  {deliveryState === "SUBMITTED_TO_SERVER" ||
                  deliveryState === "ACKNOWLEDGED_BY_CONTROL_ROOM"
                    ? "PostgreSQL Persisted"
                    : "Not Yet Transmitted"}
                </p>
              </div>

              <div
                className={`rounded-2xl border p-4 transition ${
                  deliveryState === "ACKNOWLEDGED_BY_CONTROL_ROOM"
                    ? "border-[#34D399] bg-[#34D399]/10"
                    : "border-[#253244] bg-[#0B1018] opacity-65"
                }`}
              >
                <ShieldCheck className="h-5 w-5 text-[#34D399]" />
                <p className="mt-2 text-xs font-bold text-[#F8FAFC]">Acknowledged by Control Room</p>
                <p className="mt-1 text-[11px] text-[#A1AAB8]">
                  {deliveryState === "ACKNOWLEDGED_BY_CONTROL_ROOM"
                    ? "Operator Confirmed"
                    : "Awaiting Dispatch"}
                </p>
              </div>
            </div>

            {/* Progress & Local Record Inspector */}
            <div className="rounded-2xl border border-[#253244] bg-[#07090D] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[#A1AAB8] flex items-center gap-1.5">
                  {deliveryState === "RETRYING" && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#38BDF8]" />}
                  {deliveryState === "SAVED_ON_DEVICE" && <AlertTriangle className="h-3.5 w-3.5 text-[#FBBF24]" />}
                  {deliveryState === "ACKNOWLEDGED_BY_CONTROL_ROOM" && <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" />}
                  Sync Progress
                </span>
                <span className="font-mono text-[#38BDF8]">{syncProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#182231]">
                <div
                  className="h-full bg-gradient-to-r from-[#FBBF24] via-[#38BDF8] to-[#34D399] transition-all duration-500"
                  style={{ width: `${syncProgress}%` }}
                />
              </div>

              {localPayload && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[11px] font-mono text-[#A1AAB8]">
                  <div>
                    <span className="text-[#64748B] block">LOCAL ID</span>
                    {localPayload.id}
                  </div>
                  <div>
                    <span className="text-[#64748B] block">IDEMPOTENCY</span>
                    {localPayload.idemKey}
                  </div>
                  <div>
                    <span className="text-[#64748B] block">RETRIES</span>
                    {localPayload.retries} / 5
                  </div>
                  <div>
                    <span className="text-[#64748B] block">CAPTURED</span>
                    {localPayload.createdAt}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

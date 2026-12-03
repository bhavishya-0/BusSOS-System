"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { NetworkMode } from "@bussos/shared";
import { Activity, AlertTriangle, CheckCircle2, CloudOff, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { useConnectivity } from "@/components/providers/connectivity-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { formatRelativeTime } from "@/lib/utils";

interface ServerDiagRecord {
  id: string;
  localId: string;
  idempotencyKey: string;
  state: string;
  retryCount: number;
  latencyMs: number | null;
  networkMode: string;
  createdAt: string;
  incident?: { code: string; status: string; category: string; isDemoData: boolean } | null;
}

export default function DiagnosticsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const {
    browserOnline,
    simulatedMode,
    effectiveMode,
    networkInfo,
    lastConnectedAt,
    offlineQueue,
    syncLogs,
    isSyncing,
    simulateApiFailure,
    simulateTimeout,
    setSimulatedMode,
    setSimulateApiFailure,
    setSimulateTimeout,
    syncNow,
    retryItem,
    submitIncidentResilient,
  } = useConnectivity();

  const [serverMetrics, setServerMetrics] = useState<{
    totalSyncRecords: number;
    successCount: number;
    failedCount: number;
    totalRetries: number;
    avgLatencyMs: number;
  } | null>(null);
  const [serverRecords, setServerRecords] = useState<ServerDiagRecord[]>([]);

  const loadDiagnostics = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetch("/api/diagnostics");
      if (res.ok) {
        const data = await res.json();
        setServerMetrics(data.metrics);
        setServerRecords(data.records ?? []);
      }
    } catch {
      // Offline
    }
  }, [user]);

  useEffect(() => {
    loadDiagnostics();
  }, [loadDiagnostics]);

  const triggerTestOfflineCapture = async () => {
    const res = await submitIncidentResilient({
      category: "BREAKDOWN",
      severity: "MEDIUM",
      description: `Connectivity diagnostics test report (${effectiveMode}).`,
      latitude: 37.7897,
      longitude: -122.4014,
      locationAccuracy: 20,
      locationLabel: "Diagnostics Test Corridor",
      busId: null,
      routeId: null,
      isSos: false,
      isAnonymous: false,
      attachment: null,
    });
    pushToast({
      title: res.mode === "ONLINE_SUBMITTED" ? "Test Synced to Server" : "Saved Locally on Device",
      description: `Queue state: ${res.record.queueState}`,
      tone: res.mode === "ONLINE_SUBMITTED" ? "success" : "warning",
    });
    loadDiagnostics();
  };

  const pendingCount = offlineQueue.filter((i) =>
    ["SAVED_ON_DEVICE", "WAITING_FOR_CONNECTION", "FAILED", "SENDING"].includes(i.queueState)
  ).length;

  return (
    <AppShell
      title="Connectivity Diagnostics & Resilience Lab"
      subtitle="Real browser network state, IndexedDB queue telemetry, and fault-injection simulator"
    >
      {/* Top Honest Telemetry Grid */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[10px] uppercase text-[#64748B]">Browser Online API</p>
          <p className={`mt-1 font-mono text-lg font-bold ${browserOnline ? "text-[#34D399]" : "text-[#FF4D5A]"}`}>
            {browserOnline ? "navigator.onLine = true" : "OFFLINE"}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {networkInfo.supported
              ? `Browser NetInfo: ${networkInfo.effectiveType || "unknown"} (${networkInfo.rttMs ?? "?"}ms RTT)`
              : "Network Information API unsupported in this browser (cellular signal not measured)"}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[10px] uppercase text-[#64748B]">Pending Local Queue</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#FBBF24]">{pendingCount}</p>
          <p className="mt-1 text-[11px] text-[#64748B]">Stored in IndexedDB</p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[10px] uppercase text-[#64748B]">Successful Syncs</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#34D399]">
            {serverMetrics?.successCount ?? offlineQueue.filter((q) => ["SUBMITTED", "ACKNOWLEDGED"].includes(q.queueState)).length}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">Deduplicated by idempotencyKey</p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[10px] uppercase text-[#64748B]">Avg Sync Latency</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#38BDF8]">
            {serverMetrics?.avgLatencyMs ?? 0} ms
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Total Retries: {serverMetrics?.totalRetries ?? 0}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[10px] uppercase text-[#64748B]">Last Connected</p>
          <p className="mt-1 font-mono text-sm font-bold text-[#F8FAFC]">
            {lastConnectedAt ? formatRelativeTime(lastConnectedAt) : "Not recorded"}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Active Mode: {effectiveMode}
          </p>
        </div>
      </div>

      {/* Simulator & Actions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-3xl p-6 lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#38BDF8]" /> Fault &amp; Network Simulator
            </h2>
            <StatusBadge tone="amber">Simulated Controls</StatusBadge>
          </div>
          <p className="text-xs text-[#A1AAB8]">
            Override the client transport layer to test offline IndexedDB capture, API errors,
            timeouts, and exponential backoff recovery without disconnecting Wi-Fi.
          </p>

          <div className="grid grid-cols-2 gap-2">
            {(["CONNECTED", "WEAK", "OFFLINE", "RESTORED"] as NetworkMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setSimulatedMode(mode === "CONNECTED" ? null : mode)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  (simulatedMode ?? "CONNECTED") === mode
                    ? mode === "OFFLINE"
                      ? "border-[#FF4D5A] bg-[#E63946]/15 text-[#FF4D5A]"
                      : mode === "WEAK"
                      ? "border-[#FBBF24] bg-[#FBBF24]/15 text-[#FBBF24]"
                      : "border-[#34D399] bg-[#34D399]/15 text-[#34D399]"
                    : "border-[#253244] bg-[#07090D] text-[#A1AAB8]"
                }`}
              >
                {mode === "OFFLINE" ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
                {mode}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-xs text-[#A1AAB8] cursor-pointer">
              <span>Simulate API 503 Failure</span>
              <input
                type="checkbox"
                checked={simulateApiFailure}
                onChange={(e) => setSimulateApiFailure(e.target.checked)}
                className="h-4 w-4 accent-[#FF4D5A]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-xs text-[#A1AAB8] cursor-pointer">
              <span>Simulate Request Timeout</span>
              <input
                type="checkbox"
                checked={simulateTimeout}
                onChange={(e) => setSimulateTimeout(e.target.checked)}
                className="h-4 w-4 accent-[#FBBF24]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              onClick={triggerTestOfflineCapture}
              className="rounded-xl bg-[#E63946] py-2.5 text-xs font-semibold text-white hover:bg-[#FF4D5A]"
            >
              Create Test Report
            </button>
            <button
              disabled={isSyncing}
              onClick={async () => {
                setSimulateApiFailure(false);
                setSimulateTimeout(false);
                setSimulatedMode("RESTORED");
                await syncNow({ simulateFailure: false, simulateTimeout: false, forceManual: true });
                loadDiagnostics();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#34D399] py-2.5 text-xs font-bold text-[#07090D]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              Successful Retry
            </button>
          </div>
        </div>

        {/* Local Sync Logs & Server Sync History */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between border-b border-[#253244] pb-3">
            <h2 className="font-display text-lg font-bold">IndexedDB Queue &amp; Sync Trace</h2>
            <span className="font-mono text-xs text-[#64748B]">{offlineQueue.length} local items</span>
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {offlineQueue.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748B]">
                Queue empty. Switch to OFFLINE and click &quot;Create Test Report&quot; to observe IndexedDB buffering.
              </p>
            ) : (
              offlineQueue.map((item) => (
                <div key={item.localId} className="flex items-center justify-between rounded-xl border border-[#253244] bg-[#07090D] p-3 text-xs">
                  <div>
                    <p className="font-mono font-bold text-[#F8FAFC]">
                      {item.serverCode || item.localId.slice(0, 14)} · {item.category}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Retries: {item.retryCount}/5 {item.errorMessage ? `· ${item.errorMessage}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      tone={
                        item.queueState === "SUBMITTED" || item.queueState === "ACKNOWLEDGED"
                          ? "green"
                          : item.queueState === "FAILED"
                          ? "red"
                          : "amber"
                      }
                    >
                      {item.queueState}
                    </StatusBadge>
                    {["FAILED", "WAITING_FOR_CONNECTION", "SAVED_ON_DEVICE"].includes(item.queueState) && (
                      <button onClick={() => retryItem(item.localId)} className="text-[11px] text-[#38BDF8] hover:underline">
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-[#253244] pt-4">
            <p className="mb-2 font-mono text-[10px] uppercase text-[#64748B]">RECENT SYNC EVENT STREAM</p>
            <div className="max-h-44 space-y-1.5 overflow-y-auto font-mono text-[11px]">
              {syncLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 rounded-lg bg-[#07090D] px-2.5 py-1.5 text-[#A1AAB8]">
                  {log.event.includes("FAILED") ? (
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-[#FF4D5A]" />
                  ) : log.event === "SAVED_ON_DEVICE" ? (
                    <CloudOff className="mt-0.5 h-3 w-3 shrink-0 text-[#FBBF24]" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#34D399]" />
                  )}
                  <span>
                    <strong className="text-[#F8FAFC]">[{log.event}]</strong> {log.detail}
                  </span>
                </div>
              ))}
              {serverRecords.length > 0 && (
                <div className="pt-2 text-[#64748B]">
                  Server Sync Records Logged: {serverRecords.length}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

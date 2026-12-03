"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BUS_STATUSES, type BusStatus } from "@bussos/shared";
import { AlertTriangle, Bus, MapPin, Radio, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useConnectivity } from "@/components/providers/connectivity-provider";
import { useRealtimeChannel } from "@/components/shared/realtime-hook";
import { formatRelativeTime } from "@/lib/utils";

interface BusRecord {
  id: string;
  busNumber: string;
  registrationNumber: string;
  status: BusStatus;
  gpsStatus: string;
  latitude: number;
  longitude: number;
  speedKmh: number;
  route?: {
    id: string;
    routeNumber: string;
    name: string;
    origin: string;
    destination: string;
  } | null;
}

interface IncidentRow {
  id: string;
  code: string;
  category: string;
  severity: string;
  status: string;
  description: string;
  locationLabel: string;
  createdAt: string;
}

export default function DriverPage() {
  const { user, loading } = useAuth();
  const { pushToast } = useToast();
  const { submitIncidentResilient } = useConnectivity();
  const [buses, setBuses] = useState<BusRecord[]>([]);
  const [selectedBusId, setSelectedBusId] = useState<string>("");
  const [incidents, setIncidents] = useState<IncidentRow[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadData = useCallback(async () => {
    const [bRes, iRes] = await Promise.all([
      fetch("/api/buses"),
      fetch("/api/incidents?limit=15"),
    ]);
    if (bRes.ok) {
      const bData = await bRes.json();
      setBuses(bData.buses ?? []);
      if (!selectedBusId && bData.buses?.length) {
        const assigned = user?.driverProfile?.busAssignments?.[0]?.busId;
        setSelectedBusId(assigned || bData.buses[0].id);
      }
    }
    if (iRes.ok) {
      const iData = await iRes.json();
      setIncidents(iData.incidents ?? []);
    }
  }, [selectedBusId, user]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  useRealtimeChannel(() => {
    if (user) loadData();
  });

  const activeBus = buses.find((b) => b.id === selectedBusId) ?? buses[0];

  const handleStatusChange = async (status: BusStatus) => {
    if (!activeBus) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/buses/${activeBus.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Update failed");
      }
      pushToast({ title: `${activeBus.busNumber} updated`, description: `Status set to ${status}`, tone: "success" });
      await loadData();
    } catch (err) {
      pushToast({ title: "Status update failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const triggerDriverAlert = async (category: "BREAKDOWN" | "ACCIDENT" | "SECURITY_THREAT") => {
    if (!activeBus) return;
    const res = await submitIncidentResilient({
      category,
      severity: category === "BREAKDOWN" ? "HIGH" : "CRITICAL",
      description: `Driver console alert triggered for ${activeBus.busNumber} (${activeBus.route?.routeNumber || "Unassigned"}).`,
      latitude: activeBus.latitude,
      longitude: activeBus.longitude,
      locationAccuracy: 10,
      locationLabel: `${activeBus.busNumber} Cab Telemetry`,
      busId: activeBus.id,
      routeId: activeBus.route?.id ?? null,
      isSos: true,
      isAnonymous: false,
      attachment: null,
    });
    pushToast({
      title: res.mode === "ONLINE_SUBMITTED" ? "Driver Alert Sent" : "Saved Offline on Device",
      description:
        res.mode === "ONLINE_SUBMITTED"
          ? "Control Room notified of vehicle emergency."
          : "Network unavailable; queued in IndexedDB for automatic sync.",
      tone: res.mode === "ONLINE_SUBMITTED" ? "warning" : "info",
    });
    if (res.mode === "ONLINE_SUBMITTED" && category !== "BREAKDOWN") {
      await handleStatusChange("EMERGENCY");
    }
    loadData();
  };

  if (loading) {
    return (
      <AppShell title="Driver Console">
        <div className="h-64 animate-pulse rounded-3xl bg-[#111824]" />
      </AppShell>
    );
  }

  if (!user || !["DRIVER", "OPERATOR", "ADMIN"].includes(user.role)) {
    return (
      <AppShell title="Driver Console">
        <div className="glass-panel mx-auto max-w-lg rounded-3xl p-8 text-center space-y-4">
          <Bus className="mx-auto h-10 w-10 text-[#FBBF24]" />
          <h2 className="font-display text-xl font-bold">Driver Access Required</h2>
          <p className="text-sm text-[#A1AAB8]">
            Sign in with a Driver, Operator, or Admin account (or choose Driver in Demo Mode).
          </p>
          <Link href="/login" className="inline-block rounded-xl bg-[#E63946] px-5 py-2.5 text-xs font-semibold text-white">
            Go to Sign In
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Driver Safety Console"
      subtitle="Vehicle telemetry, route status, and direct Control Room escalation"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Vehicle & Status Controls */}
        <div className="space-y-6 lg:col-span-7">
          <div className="glass-panel rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-[#64748B]">ASSIGNED VEHICLE</p>
                <div className="mt-1 flex items-center gap-3">
                  <select
                    value={selectedBusId}
                    onChange={(e) => setSelectedBusId(e.target.value)}
                    className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 font-mono text-sm font-bold text-[#F8FAFC]"
                  >
                    {buses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.busNumber} ({b.registrationNumber})
                      </option>
                    ))}
                  </select>
                  {activeBus && (
                    <StatusBadge
                      tone={
                        activeBus.status === "EMERGENCY"
                          ? "red"
                          : activeBus.status === "BREAKDOWN" || activeBus.status === "DELAYED"
                          ? "amber"
                          : "green"
                      }
                      pulse={activeBus.status === "EMERGENCY"}
                    >
                      {activeBus.status}
                    </StatusBadge>
                  )}
                </div>
              </div>
              {user.driverProfile && (
                <div className="text-right font-mono text-xs text-[#A1AAB8]">
                  <p>BADGE: {user.driverProfile.badgeCode}</p>
                  <p className="text-[#64748B]">{user.driverProfile.licenseNumber}</p>
                </div>
              )}
            </div>

            {activeBus && (
              <div className="grid gap-3 sm:grid-cols-3 rounded-2xl border border-[#253244] bg-[#07090D] p-4 text-xs">
                <div>
                  <span className="text-[#64748B] block">Assigned Route</span>
                  <span className="font-semibold text-[#38BDF8]">
                    {activeBus.route ? `${activeBus.route.routeNumber} · ${activeBus.route.name}` : "Unassigned"}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B] block">GPS Telemetry</span>
                  <span className="font-mono text-[#F8FAFC]">
                    {activeBus.latitude.toFixed(4)}, {activeBus.longitude.toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B] block">GPS Lock</span>
                  <span className="font-mono text-[#34D399]">{activeBus.gpsStatus}</span>
                </div>
              </div>
            )}

            <div>
              <p className="mb-2.5 font-mono text-xs uppercase text-[#64748B]">
                Update Operational Bus Status
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BUS_STATUSES.map((status) => (
                  <button
                    key={status}
                    disabled={updatingStatus || !activeBus}
                    onClick={() => handleStatusChange(status)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      activeBus?.status === status
                        ? status === "EMERGENCY"
                          ? "border-[#FF4D5A] bg-[#E63946]/20 text-[#FF4D5A]"
                          : "border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]"
                        : "border-[#253244] bg-[#111824] text-[#A1AAB8] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {status.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Priority Cab Escalation */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F8FAFC]">
                  Priority Cab Emergency Dispatch
                </h3>
                <p className="text-xs text-[#A1AAB8]">
                  Alert Control Room immediately with vehicle ID and route coordinates.
                </p>
              </div>
              <Radio className="h-5 w-5 text-[#FF4D5A]" />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <button
                onClick={() => triggerDriverAlert("BREAKDOWN")}
                className="rounded-2xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-4 text-left hover:bg-[#FBBF24]/20 transition"
              >
                <AlertTriangle className="h-5 w-5 text-[#FBBF24]" />
                <p className="mt-2 text-xs font-bold text-[#F8FAFC]">Report Breakdown</p>
                <p className="mt-0.5 text-[11px] text-[#A1AAB8]">Dispatch relief vehicle</p>
              </button>
              <button
                onClick={() => triggerDriverAlert("ACCIDENT")}
                className="rounded-2xl border border-[#E63946]/50 bg-[#E63946]/15 p-4 text-left hover:bg-[#E63946]/25 transition"
              >
                <ShieldAlert className="h-5 w-5 text-[#FF4D5A]" />
                <p className="mt-2 text-xs font-bold text-[#F8FAFC]">Road Accident SOS</p>
                <p className="mt-0.5 text-[11px] text-[#A1AAB8]">Critical dispatch priority</p>
              </button>
              <button
                onClick={() => triggerDriverAlert("SECURITY_THREAT")}
                className="rounded-2xl border border-[#E63946]/50 bg-[#E63946]/15 p-4 text-left hover:bg-[#E63946]/25 transition"
              >
                <ShieldAlert className="h-5 w-5 text-[#FF4D5A]" />
                <p className="mt-2 text-xs font-bold text-[#F8FAFC]">Silent Security Alert</p>
                <p className="mt-0.5 text-[11px] text-[#A1AAB8]">Notify transit security</p>
              </button>
            </div>
          </div>
        </div>

        {/* Driver Incident History */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#253244] pb-3">
            <h3 className="font-display text-lg font-bold">Recent Cab &amp; Route Alerts</h3>
            <span className="font-mono text-xs text-[#64748B]">{incidents.length} records</span>
          </div>

          {incidents.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">No recent alerts logged.</p>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {incidents.map((inc) => (
                <div key={inc.id} className="rounded-2xl border border-[#253244] bg-[#07090D] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#F8FAFC]">{inc.code}</span>
                    <StatusBadge tone={inc.status === "RESOLVED" ? "green" : inc.severity === "CRITICAL" ? "red" : "cyan"}>
                      {inc.status}
                    </StatusBadge>
                  </div>
                  <p className="text-xs font-medium text-[#38BDF8]">{inc.category}</p>
                  <p className="text-xs text-[#A1AAB8] line-clamp-2">{inc.description}</p>
                  <p className="flex items-center gap-1 text-[11px] text-[#64748B]">
                    <MapPin className="h-3 w-3" /> {inc.locationLabel} · {formatRelativeTime(inc.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CATEGORY_META,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  STATUS_META,
  type IncidentCategory,
  type IncidentSeverity,
  type IncidentStatus,
} from "@bussos/shared";
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  CloudOff,
  FileText,
  Lock,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAuth } from "@/components/providers/auth-provider";
import { useConnectivity } from "@/components/providers/connectivity-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useRealtimeChannel } from "@/components/shared/realtime-hook";
import { formatRelativeTime } from "@/lib/utils";

interface BusOption {
  id: string;
  busNumber: string;
  routeId?: string | null;
  route?: { id: string; routeNumber: string; name: string } | null;
}

interface RouteOption {
  id: string;
  routeNumber: string;
  name: string;
}

interface ServerIncident {
  id: string;
  code: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  description: string;
  locationLabel: string;
  capturedOffline: boolean;
  isAnonymous: boolean;
  createdAt: string;
  bus?: { busNumber: string } | null;
  route?: { routeNumber: string; name: string } | null;
  timeline?: Array<{ id: string; actorLabel: string; message: string; createdAt: string }>;
}

interface ContactItem {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  notifyOnSos: boolean;
}

export default function PassengerPage() {
  const { user, loading, refreshUser } = useAuth();
  const {
    effectiveMode,
    isEffectivelyOnline,
    offlineQueue,
    isSyncing,
    submitIncidentResilient,
    syncNow,
    retryItem,
    setSimulatedMode,
  } = useConnectivity();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"sos" | "report" | "history" | "safety">("sos");
  const [buses, setBuses] = useState<BusOption[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [incidents, setIncidents] = useState<ServerIncident[]>([]);
  const [contacts, setContacts] = useState<ContactItem[]>([]);

  // SOS & Report State
  const [sosCategory, setSosCategory] = useState<IncidentCategory>("MEDICAL");
  const [sosDescription, setSosDescription] = useState("");
  const [selectedBusId, setSelectedBusId] = useState<string>("");
  const [selectedRouteId, setSelectedRouteId] = useState<string>("");
  const [isAnonymous, setIsAnonymous] = useState(false);

  // GPS State
  const [gpsStatus, setGpsStatus] = useState<"IDLE" | "LOCATING" | "LOCKED" | "DENIED">("IDLE");
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [showGpsExplainer, setShowGpsExplainer] = useState(false);

  // Accidental Cancellation Countdown State
  const [countdown, setCountdown] = useState<number | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Detailed Report Form State
  const [reportCategory, setReportCategory] = useState<IncidentCategory>("HARASSMENT");
  const [reportSeverity, setReportSeverity] = useState<IncidentSeverity>("HIGH");
  const [reportDescription, setReportDescription] = useState("");
  const [attachment, setAttachment] = useState<{
    fileName: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    sizeBytes: number;
    dataUrl: string;
  } | null>(null);

  // Emergency Contact Form
  const [contactName, setContactName] = useState("");
  const [contactRel, setContactRel] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [bRes, rRes] = await Promise.all([fetch("/api/buses"), fetch("/api/routes")]);
      if (bRes.ok) {
        const bData = await bRes.json();
        setBuses(bData.buses ?? []);
        if (!selectedBusId && bData.buses?.length) {
          setSelectedBusId(user?.passengerProfile?.preferredBusId || bData.buses[0].id);
        }
      }
      if (rRes.ok) {
        const rData = await rRes.json();
        setRoutes(rData.routes ?? []);
        if (!selectedRouteId && rData.routes?.length) {
          setSelectedRouteId(user?.passengerProfile?.preferredRouteId || rData.routes[0].id);
        }
      }
      if (user) {
        const [iRes, cRes] = await Promise.all([
          fetch("/api/incidents?limit=25"),
          fetch("/api/emergency-contacts"),
        ]);
        if (iRes.ok) {
          const iData = await iRes.json();
          setIncidents(iData.incidents ?? []);
        }
        if (cRes.ok) {
          const cData = await cRes.json();
          setContacts(cData.contacts ?? []);
        }
      }
    } catch {
      // Offline mode: local IndexedDB queue remains accessible
    }
  }, [selectedBusId, selectedRouteId, user]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  useRealtimeChannel(() => {
    if (user && isEffectivelyOnline) {
      loadWorkspaceData();
    }
  });

  const requestGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("DENIED");
      return;
    }
    setGpsStatus("LOCATING");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
        setGpsStatus("LOCKED");
        setShowGpsExplainer(false);
      },
      () => {
        setGpsStatus("DENIED");
        pushToast({
          title: "GPS Unavailable — Continuing Without GPS",
          description: "You can still submit your SOS using your selected bus and route.",
          tone: "warning",
        });
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const executeSosSubmission = useCallback(async () => {
    const activeBus = buses.find((b) => b.id === selectedBusId);
    const activeRoute = routes.find((r) => r.id === selectedRouteId);

    const res = await submitIncidentResilient({
      category: sosCategory,
      severity: CATEGORY_META[sosCategory].defaultSeverity,
      description:
        sosDescription.trim() ||
        `Quick SOS: ${CATEGORY_META[sosCategory].label} onboard ${activeBus?.busNumber || "Transit Bus"}.`,
      latitude: coords?.lat ?? null,
      longitude: coords?.lng ?? null,
      locationAccuracy: coords?.accuracy ?? null,
      locationLabel: coords
        ? `GPS Lock (±${coords.accuracy}m)`
        : activeRoute
        ? `${activeRoute.routeNumber} Corridor (No GPS)`
        : "Reported without GPS",
      busId: selectedBusId || null,
      routeId: selectedRouteId || null,
      isSos: true,
      isAnonymous,
      attachment: null,
    });

    setSosDescription("");
    if (res.mode === "ONLINE_SUBMITTED") {
      pushToast({
        title: `SOS Submitted (${res.record.serverCode})`,
        description: "Transmitted to Control Room. Awaiting operator acknowledgement.",
        tone: "success",
      });
    } else {
      pushToast({
        title: "Saved on Device (Offline Queue)",
        description: "Waiting for connection. Will auto-sync when network returns.",
        tone: "warning",
      });
    }
    setTab("history");
    loadWorkspaceData();
  }, [
    buses,
    coords,
    isAnonymous,
    loadWorkspaceData,
    pushToast,
    routes,
    selectedBusId,
    selectedRouteId,
    sosCategory,
    sosDescription,
    submitIncidentResilient,
  ]);

  const startSosCountdown = () => {
    if (countdown !== null) return;
    setCountdown(3);
    countdownTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
          executeSosSubmission();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const cancelSosCountdown = () => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    countdownTimerRef.current = null;
    setCountdown(null);
    pushToast({ title: "SOS Cancelled", description: "Accidental activation prevented.", tone: "info" });
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      pushToast({ title: "Unsupported file", description: "Only JPEG, PNG, or WebP images allowed.", tone: "error" });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      pushToast({ title: "File too large", description: "Maximum attachment size is 2MB.", tone: "error" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        fileName: file.name,
        mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
        sizeBytes: file.size,
        dataUrl: String(reader.result),
      });
    };
    reader.readAsDataURL(file);
  };

  const submitDetailedReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDescription.trim()) {
      pushToast({ title: "Description required", description: "Please briefly describe the incident.", tone: "warning" });
      return;
    }

    const res = await submitIncidentResilient({
      category: reportCategory,
      severity: reportSeverity,
      description: reportDescription.trim(),
      latitude: coords?.lat ?? null,
      longitude: coords?.lng ?? null,
      locationAccuracy: coords?.accuracy ?? null,
      locationLabel: coords ? `GPS Lock (±${coords.accuracy}m)` : "Route Corridor Context",
      busId: selectedBusId || null,
      routeId: selectedRouteId || null,
      isSos: false,
      isAnonymous,
      attachment,
    });

    setReportDescription("");
    setAttachment(null);
    pushToast({
      title: res.mode === "ONLINE_SUBMITTED" ? `Report Submitted (${res.record.serverCode})` : "Report Saved Offline",
      description:
        res.mode === "ONLINE_SUBMITTED"
          ? "Control Room received your safety report."
          : "Queued in IndexedDB until connectivity is restored.",
      tone: res.mode === "ONLINE_SUBMITTED" ? "success" : "warning",
    });
    setTab("history");
    loadWorkspaceData();
  };

  const addEmergencyContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/emergency-contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: contactName, relationship: contactRel, phone: contactPhone, notifyOnSos: true }),
    });
    if (res.ok) {
      setContactName("");
      setContactRel("");
      setContactPhone("");
      pushToast({ title: "Contact saved", tone: "success" });
      loadWorkspaceData();
    } else {
      const err = await res.json().catch(() => ({}));
      pushToast({ title: "Invalid contact", description: err.error, tone: "error" });
    }
  };

  const deleteContact = async (id: string) => {
    await fetch(`/api/emergency-contacts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    loadWorkspaceData();
  };

  const updatePrivacyPref = async (key: "shareLocationByDefault" | "allowAnonymousReports", val: boolean) => {
    await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: val }),
    });
    await refreshUser();
    pushToast({ title: "Privacy preference updated", tone: "success" });
  };

  if (loading) {
    return (
      <AppShell title="Passenger Safety Companion">
        <div className="h-72 animate-pulse rounded-3xl bg-[#111824]" />
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell title="Passenger Safety Companion">
        <div className="glass-panel mx-auto max-w-lg rounded-3xl p-8 text-center space-y-4">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#FF4D5A]" />
          <h2 className="font-display text-xl font-bold">Sign In to Access Passenger SOS</h2>
          <p className="text-sm text-[#A1AAB8]">
            Sign in with your account or launch instant Passenger Demo Mode to test SOS, GPS, and
            offline IndexedDB queueing.
          </p>
          <Link href="/login" className="inline-block rounded-xl bg-[#E63946] px-6 py-3 text-xs font-semibold text-white">
            Sign In / Demo Mode
          </Link>
        </div>
      </AppShell>
    );
  }

  const pendingLocal = offlineQueue.filter((q) =>
    ["SAVED_ON_DEVICE", "WAITING_FOR_CONNECTION", "SENDING", "FAILED"].includes(q.queueState)
  );

  return (
    <AppShell
      title={`Welcome, ${user.name.split(" ")[0]}`}
      subtitle="Every Journey Deserves a Safer Way Home · Mobile-First Emergency Companion"
    >
      {/* Top Journey & Offline Quick Bar */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bus className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase text-[#64748B]">Active Bus</p>
              <select
                value={selectedBusId}
                onChange={(e) => setSelectedBusId(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#F8FAFC] focus:outline-none"
              >
                {buses.map((b) => (
                  <option key={b.id} value={b.id} className="bg-[#111824]">
                    {b.busNumber} {b.route ? `(${b.route.routeNumber})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MapPin className={`h-4 w-4 ${gpsStatus === "LOCKED" ? "text-[#34D399]" : "text-[#FBBF24]"}`} />
            <div>
              <p className="text-[10px] uppercase text-[#64748B]">GPS Telemetry</p>
              <p className="text-xs font-semibold text-[#F8FAFC]">
                {gpsStatus === "LOCKED" && coords
                  ? `${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}`
                  : gpsStatus === "DENIED"
                  ? "Optional (No GPS)"
                  : "Permission Idle"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowGpsExplainer(true)}
            className="rounded-lg border border-[#253244] bg-[#07090D] px-2.5 py-1 text-[11px] text-[#38BDF8]"
          >
            {gpsStatus === "LOCKED" ? "Refresh" : "Enable"}
          </button>
        </div>

        <div className="glass-panel rounded-2xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {isEffectivelyOnline ? (
              <Wifi className="h-4 w-4 text-[#34D399]" />
            ) : (
              <WifiOff className="h-4 w-4 text-[#FF4D5A]" />
            )}
            <div>
              <p className="text-[10px] uppercase text-[#64748B]">Network Test Toggle</p>
              <p className="text-xs font-semibold text-[#F8FAFC]">{effectiveMode}</p>
            </div>
          </div>
          <button
            onClick={() => setSimulatedMode(isEffectivelyOnline ? "OFFLINE" : null)}
            className="rounded-lg border border-[#253244] bg-[#07090D] px-2.5 py-1 text-[11px] text-[#A1AAB8] hover:text-[#F8FAFC]"
          >
            {isEffectivelyOnline ? "Test Offline" : "Go Online"}
          </button>
        </div>
      </div>

      {/* GPS Privacy Explainer Modal */}
      {showGpsExplainer && (
        <div className="mb-6 rounded-2xl border border-[#38BDF8]/40 bg-[#111824] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl text-xs text-[#A1AAB8]">
            <p className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[#38BDF8]" /> Why BusSOS Requests Location
            </p>
            <p className="mt-1">
              Your coordinates are only attached to emergency SOS alerts and safety reports to guide
              dispatchers. You can still submit reports without granting GPS permission.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowGpsExplainer(false)}
              className="rounded-lg border border-[#253244] px-3 py-1.5 text-xs text-[#A1AAB8]"
            >
              Skip GPS
            </button>
            <button
              onClick={requestGps}
              className="rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#07090D]"
            >
              Allow GPS Capture
            </button>
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: "sos", label: "Quick SOS", icon: ShieldAlert },
          { id: "report", label: "Detailed Report", icon: FileText },
          { id: "history", label: `History & Queue (${pendingLocal.length + incidents.length})`, icon: Clock },
          { id: "safety", label: "Contacts & Privacy", icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-[#182231] border border-[#38BDF8]/50 text-[#F8FAFC]"
                  : "border border-[#253244] bg-[#0B1018] text-[#A1AAB8] hover:text-[#F8FAFC]"
              }`}
            >
              <Icon className="h-4 w-4 text-[#38BDF8]" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: QUICK SOS */}
      {tab === "sos" && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:col-span-6 flex flex-col items-center text-center">
            <StatusBadge tone={isEffectivelyOnline ? "cyan" : "amber"} pulse>
              {isEffectivelyOnline ? "Live Network Ready" : "Offline Mode — Will Save on Device"}
            </StatusBadge>

            <div className="relative my-8 flex items-center justify-center">
              <span className="absolute h-52 w-52 rounded-full border border-[#E63946]/30 animate-ping" />
              <span className="absolute h-44 w-44 rounded-full bg-[#E63946]/20 blur-xl" />
              <button
                onClick={startSosCountdown}
                disabled={countdown !== null}
                className="relative flex h-40 w-40 flex-col items-center justify-center rounded-full border-4 border-[#FF4D5A] bg-gradient-to-b from-[#FF4D5A] to-[#B91C1C] text-white shadow-2xl shadow-[#E63946]/45 transition-transform active:scale-95 hover:scale-105"
              >
                <ShieldAlert className="h-12 w-12 mb-1" />
                <span className="font-display text-xl font-bold tracking-wider">
                  {countdown !== null ? `${countdown}s` : "TAP SOS"}
                </span>
              </button>
            </div>

            {countdown !== null ? (
              <div className="w-full max-w-sm rounded-2xl border border-[#FF4D5A] bg-[#E63946]/15 p-4 space-y-3">
                <p className="text-sm font-bold text-[#F8FAFC]">
                  Sending {CATEGORY_META[sosCategory].label} SOS in {countdown}s...
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={cancelSosCountdown}
                    className="flex-1 rounded-xl border border-[#253244] bg-[#07090D] py-2.5 text-xs font-semibold text-[#F8FAFC]"
                  >
                    <X className="mr-1 inline h-3.5 w-3.5" /> Cancel (Accidental Tap)
                  </button>
                  <button
                    onClick={() => {
                      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
                      countdownTimerRef.current = null;
                      setCountdown(null);
                      executeSosSubmission();
                    }}
                    className="flex-1 rounded-xl bg-[#E63946] py-2.5 text-xs font-semibold text-white"
                  >
                    Send Now
                  </button>
                </div>
              </div>
            ) : (
              <p className="max-w-sm text-xs text-[#A1AAB8]">
                Includes a 3-second accidental cancellation guard. Works seamlessly online or
                offline via IndexedDB.
              </p>
            )}
          </div>

          <div className="glass-panel rounded-3xl p-6 lg:col-span-6 space-y-5">
            <div>
              <p className="font-mono text-xs uppercase text-[#64748B]">1. Emergency Category</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {INCIDENT_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSosCategory(cat)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      sosCategory === cat
                        ? "border-[#FF4D5A] bg-[#E63946]/15 text-[#F8FAFC]"
                        : "border-[#253244] bg-[#07090D] text-[#A1AAB8] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {CATEGORY_META[cat].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-mono text-xs uppercase text-[#64748B]">
                2. Optional Quick Details
              </label>
              <textarea
                rows={3}
                value={sosDescription}
                onChange={(e) => setSosDescription(e.target.value)}
                placeholder="Optional: seat location, description of person/hazard, injuries..."
                className="mt-2 w-full rounded-xl border border-[#253244] bg-[#07090D] p-3 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <label className="flex items-center justify-between rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-xs text-[#A1AAB8] cursor-pointer">
              <span>Submit anonymously (hide my identity from display)</span>
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-4 w-4 accent-[#38BDF8]"
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 2: DETAILED INCIDENT REPORT */}
      {tab === "report" && (
        <form onSubmit={submitDetailedReport} className="glass-panel mx-auto max-w-2xl rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold">Submit Detailed Safety Incident</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#A1AAB8]">Category</label>
              <select
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value as IncidentCategory)}
                className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2.5 text-sm text-[#F8FAFC]"
              >
                {INCIDENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_META[c].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A1AAB8]">Severity</label>
              <select
                value={reportSeverity}
                onChange={(e) => setReportSeverity(e.target.value as IncidentSeverity)}
                className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2.5 text-sm text-[#F8FAFC]"
              >
                {INCIDENT_SEVERITIES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#A1AAB8]">Bus</label>
              <select
                value={selectedBusId}
                onChange={(e) => setSelectedBusId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2.5 text-sm text-[#F8FAFC]"
              >
                {buses.map((b) => (
                  <option key={b.id} value={b.id}>{b.busNumber}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A1AAB8]">Route</label>
              <select
                value={selectedRouteId}
                onChange={(e) => setSelectedRouteId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2.5 text-sm text-[#F8FAFC]"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>{r.routeNumber} · {r.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#A1AAB8]">Description</label>
            <textarea
              required
              rows={4}
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              placeholder="Describe what happened, location inside the vehicle, and immediate risks..."
              className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] p-3 text-sm text-[#F8FAFC]"
            />
          </div>

          <div className="rounded-xl border border-dashed border-[#253244] bg-[#07090D] p-4">
            <label className="flex cursor-pointer items-center justify-between text-xs text-[#A1AAB8]">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-[#38BDF8]" />
                {attachment ? `${attachment.fileName} (${Math.round(attachment.sizeBytes / 1024)} KB)` : "Optional Photo Evidence (JPEG/PNG/WebP ≤ 2MB)"}
              </span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAttachmentChange} className="hidden" />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#A1AAB8]">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="h-4 w-4 accent-[#38BDF8]"
            />
            Submit anonymously
          </label>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#38BDF8] py-3 text-sm font-bold text-[#07090D] hover:bg-[#7DD3FC]"
          >
            {isEffectivelyOnline ? "Submit Safety Report" : "Save Report Offline to Queue"}
          </button>
        </form>
      )}

      {/* TAB 3: HISTORY & OFFLINE QUEUE */}
      {tab === "history" && (
        <div className="space-y-6">
          {/* IndexedDB Offline Queue */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <CloudOff className="h-5 w-5 text-[#FBBF24]" />
                  Device Offline Queue (IndexedDB)
                </h2>
                <p className="text-xs text-[#A1AAB8]">
                  Persists across browser restarts. Reports stay &quot;Saved on Device&quot; until confirmed by the server.
                </p>
              </div>
              <button
                disabled={!isEffectivelyOnline || isSyncing || pendingLocal.length === 0}
                onClick={() => syncNow({ forceManual: true })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#07090D] disabled:opacity-40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                Sync Pending Now
              </button>
            </div>

            {offlineQueue.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748B]">
                No local offline captures on this device.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {offlineQueue.map((item) => (
                  <div key={item.localId} className="rounded-2xl border border-[#253244] bg-[#07090D] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#F8FAFC]">
                        {item.serverCode || item.localId.slice(0, 14)}
                      </span>
                      <StatusBadge
                        tone={
                          item.queueState === "ACKNOWLEDGED" || item.queueState === "SUBMITTED"
                            ? "green"
                            : item.queueState === "FAILED"
                            ? "red"
                            : "amber"
                        }
                      >
                        {item.queueState.replace(/_/g, " ")}
                      </StatusBadge>
                    </div>
                    <p className="text-xs font-semibold text-[#38BDF8]">
                      {CATEGORY_META[item.category]?.label || item.category}
                    </p>
                    <p className="text-xs text-[#A1AAB8]">{item.description}</p>
                    {item.errorMessage && (
                      <p className="text-[11px] text-[#FF4D5A] flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> {item.errorMessage}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1 text-[11px] font-mono text-[#64748B]">
                      <span>Retries: {item.retryCount}/5 · {formatRelativeTime(item.createdAt)}</span>
                      {["FAILED", "WAITING_FOR_CONNECTION", "SAVED_ON_DEVICE"].includes(item.queueState) && (
                        <button
                          onClick={() => retryItem(item.localId)}
                          className="text-[#38BDF8] hover:underline"
                        >
                          Retry Sync
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Server Synced History */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Server-Verified Incident History</h2>
            {incidents.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#64748B]">
                No submitted incidents on the server yet.
              </p>
            ) : (
              <div className="space-y-3">
                {incidents.map((inc) => {
                  const meta = STATUS_META[inc.status];
                  return (
                    <div key={inc.id} className="rounded-2xl border border-[#253244] bg-[#07090D] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#F8FAFC]">{inc.code}</span>
                          {inc.capturedOffline && (
                            <StatusBadge tone="cyan">Synced from Offline</StatusBadge>
                          )}
                        </div>
                        <StatusBadge tone={meta?.tone || "neutral"}>{meta?.label || inc.status}</StatusBadge>
                      </div>
                      <p className="text-xs text-[#A1AAB8]">{inc.description}</p>
                      {inc.timeline && inc.timeline.length > 0 && (
                        <div className="space-y-1 border-t border-[#253244]/70 pt-2">
                          {inc.timeline.map((ev) => (
                            <p key={ev.id} className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                              <CheckCircle2 className="h-3 w-3 text-[#34D399]" />
                              <span className="text-[#A1AAB8]">{ev.message}</span>
                              <span>· {formatRelativeTime(ev.createdAt)}</span>
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: EMERGENCY CONTACTS, SAFETY TIPS & PRIVACY */}
      {tab === "safety" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="glass-panel rounded-3xl p-6 lg:col-span-6 space-y-4">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Phone className="h-5 w-5 text-[#38BDF8]" /> Emergency Contacts
            </h2>
            <p className="text-xs text-[#A1AAB8]">
              Trusted contacts notified (simulated SMS dispatch in demo mode) when you activate Quick SOS.
            </p>
            <div className="space-y-2">
              {contacts.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">{c.name} · <span className="text-[#38BDF8]">{c.relationship}</span></p>
                    <p className="font-mono text-[#64748B]">{c.phone}</p>
                  </div>
                  <button onClick={() => deleteContact(c.id)} className="text-[#64748B] hover:text-[#FF4D5A]" aria-label="Delete contact">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={addEmergencyContact} className="grid gap-2 sm:grid-cols-3 pt-2">
              <input required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Name" className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
              <input required value={contactRel} onChange={(e) => setContactRel(e.target.value)} placeholder="Relation" className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
              <input required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+1-555-0199" className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
              <button type="submit" className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#182231] border border-[#38BDF8]/40 py-2 text-xs font-semibold text-[#F8FAFC]">
                <Plus className="h-3.5 w-3.5" /> Add Emergency Contact
              </button>
            </form>
          </div>

          <div className="glass-panel rounded-3xl p-6 lg:col-span-6 space-y-5">
            <h2 className="font-display text-lg font-bold">Privacy &amp; Safety Preferences</h2>
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between rounded-xl border border-[#253244] bg-[#07090D] p-3.5 cursor-pointer">
                <span>Share GPS location by default during SOS</span>
                <input
                  type="checkbox"
                  checked={user.passengerProfile?.shareLocationByDefault ?? true}
                  onChange={(e) => updatePrivacyPref("shareLocationByDefault", e.target.checked)}
                  className="h-4 w-4 accent-[#38BDF8]"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-[#253244] bg-[#07090D] p-3.5 cursor-pointer">
                <span>Enable anonymous reporting option</span>
                <input
                  type="checkbox"
                  checked={user.passengerProfile?.allowAnonymousReports ?? true}
                  onChange={(e) => updatePrivacyPref("allowAnonymousReports", e.target.checked)}
                  className="h-4 w-4 accent-[#38BDF8]"
                />
              </label>
            </div>
            <div className="rounded-2xl border border-[#253244] bg-[#07090D] p-4 space-y-2 text-xs text-[#A1AAB8]">
              <p className="font-semibold text-[#F8FAFC]">Transit Safety Guidance</p>
              <p>• Stay near the driver cabin or illuminated exits if you feel unsafe.</p>
              <p>• In dead-zone tunnels, trigger SOS normally — BusSOS saves it locally and transmits automatically upon exit.</p>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

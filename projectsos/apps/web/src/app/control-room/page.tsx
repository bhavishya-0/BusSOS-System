"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  CATEGORY_META,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  STATUS_META,
  type IncidentCategory,
  type IncidentSeverity,
  type IncidentStatus,
} from "@bussos/shared";
import {
  AlertOctagon,
  CheckCircle2,
  Download,
  MapPin,
  MessageSquarePlus,
  Radio,
  Search,
  Send,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useRealtimeChannel } from "@/components/shared/realtime-hook";
import { exportToCsv, formatRelativeTime } from "@/lib/utils";
import type { MapBus, MapRoute } from "@/components/control-room/dark-fleet-map";

const DarkFleetMap = dynamic(
  () => import("@/components/control-room/dark-fleet-map").then((m) => m.DarkFleetMap),
  { ssr: false, loading: () => <div className="h-[380px] animate-pulse rounded-2xl bg-[#0B1018]" /> }
);

interface ControlIncident {
  id: string;
  code: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  description: string;
  latitude: number | null;
  longitude: number | null;
  locationLabel: string;
  isSos: boolean;
  isAnonymous: boolean;
  capturedOffline: boolean;
  isDemoData: boolean;
  createdAt: string;
  reporter?: { id: string; name: string; email: string } | null;
  bus?: { id: string; busNumber: string; status: string } | null;
  route?: { id: string; routeNumber: string; name: string } | null;
  assignments?: Array<{ id: string; responseUnit?: string | null; operator: { name: string } }>;
  timeline?: Array<{ id: string; actorLabel: string; eventType: string; message: string; isInternal: boolean; createdAt: string }>;
}

export default function ControlRoomPage() {
  const { user, loading } = useAuth();
  const { pushToast } = useToast();

  const [incidents, setIncidents] = useState<ControlIncident[]>([]);
  const [buses, setBuses] = useState<MapBus[]>([]);
  const [routes, setRoutes] = useState<MapRoute[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<{
    incident: ControlIncident;
    auditLogs: Array<{ id: string; action: string; actorEmail?: string | null; createdAt: string }>;
  } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Operator action inputs
  const [responseUnit, setResponseUnit] = useState("Metro Rapid Safety Unit Alpha-1");
  const [operatorNote, setOperatorNote] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const loadCommandCenter = useCallback(async () => {
    if (!user || !["OPERATOR", "ADMIN"].includes(user.role)) return;

    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
      ...(search ? { search } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      ...(severityFilter !== "ALL" ? { severity: severityFilter } : {}),
      ...(categoryFilter !== "ALL" ? { category: categoryFilter } : {}),
    });

    const [iRes, bRes, rRes] = await Promise.all([
      fetch(`/api/incidents?${params.toString()}`),
      fetch("/api/buses"),
      fetch("/api/routes"),
    ]);

    if (iRes.ok) {
      const iData = await iRes.json();
      setIncidents(iData.incidents ?? []);
      setTotalPages(iData.pagination?.totalPages ?? 1);
      if (!selectedId && iData.incidents?.length) {
        setSelectedId(iData.incidents[0].id);
      }
    }
    if (bRes.ok) {
      const bData = await bRes.json();
      setBuses(bData.buses ?? []);
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setRoutes(rData.routes ?? []);
    }
  }, [categoryFilter, page, search, selectedId, severityFilter, statusFilter, user]);

  const loadDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/incidents/${id}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedDetail(data);
    }
  }, []);

  useEffect(() => {
    loadCommandCenter();
  }, [loadCommandCenter]);

  useEffect(() => {
    if (selectedId && user && ["OPERATOR", "ADMIN"].includes(user.role)) {
      loadDetail(selectedId);
    }
  }, [selectedId, user, loadDetail]);

  useRealtimeChannel((eventType) => {
    if (!user || !["OPERATOR", "ADMIN"].includes(user.role)) return;
    loadCommandCenter();
    if (selectedId && eventType !== "poll:tick") {
      loadDetail(selectedId);
    }
    if (eventType === "incident:created" || eventType === "incident:synced") {
      pushToast({
        title: eventType === "incident:synced" ? "Offline SOS Synced" : "New SOS Alert Received",
        description: "Live Control Room queue updated.",
        tone: "warning",
      });
    }
  });

  const runAction = async (
    action: "ACKNOWLEDGE" | "ASSIGN" | "ESCALATE" | "RESOLVE" | "CLOSE" | "ADD_NOTE"
  ) => {
    if (!selectedId) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/incidents/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          responseUnit: action === "ASSIGN" ? responseUnit : undefined,
          note: operatorNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setOperatorNote("");
      pushToast({ title: `Action applied: ${action}`, tone: "success" });
      await Promise.all([loadCommandCenter(), loadDetail(selectedId)]);
    } catch (err) {
      pushToast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setActionBusy(false);
    }
  };

  const kpis = useMemo(() => {
    const active = incidents.filter((i) => !["RESOLVED", "CLOSED"].includes(i.status));
    return {
      total: incidents.length,
      active: active.length,
      critical: active.filter((i) => i.severity === "CRITICAL").length,
      pendingAck: incidents.filter((i) => i.status === "SUBMITTED").length,
      responding: incidents.filter((i) => ["ASSIGNED", "RESPONDING"].includes(i.status)).length,
      resolved: incidents.filter((i) => ["RESOLVED", "CLOSED"].includes(i.status)).length,
      offline: incidents.filter((i) => i.capturedOffline).length,
      activeBuses: buses.filter((b) => ["ACTIVE", "ON_ROUTE"].includes(b.status)).length,
    };
  }, [buses, incidents]);

  if (loading) {
    return (
      <AppShell title="Control Room Command Center">
        <div className="h-72 animate-pulse rounded-3xl bg-[#111824]" />
      </AppShell>
    );
  }

  if (!user || !["OPERATOR", "ADMIN"].includes(user.role)) {
    return (
      <AppShell title="Control Room Command Center">
        <div className="glass-panel mx-auto max-w-lg rounded-3xl p-8 text-center space-y-4">
          <Radio className="mx-auto h-10 w-10 text-[#38BDF8]" />
          <h2 className="font-display text-xl font-bold">Operator Authorization Required</h2>
          <p className="text-sm text-[#A1AAB8]">
            Access to the live emergency operations command center is restricted to Control Room
            Operators and Administrators. Launch Operator Demo Mode on the login screen to test.
          </p>
          <Link href="/login" className="inline-block rounded-xl bg-[#38BDF8] px-6 py-2.5 text-xs font-bold text-[#07090D]">
            Sign In / Operator Demo
          </Link>
        </div>
      </AppShell>
    );
  }

  const activeDetail = selectedDetail?.incident;

  return (
    <AppShell
      title="Emergency Operations Command Center"
      subtitle="Live fleet telemetry, incident triage, offline-synced alert recovery, and dispatch"
    >
      {/* Top KPI Row */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: "Total", val: kpis.total, color: "text-[#F8FAFC]" },
          { label: "Active", val: kpis.active, color: "text-[#38BDF8]" },
          { label: "Critical", val: kpis.critical, color: "text-[#FF4D5A]" },
          { label: "Pending Ack", val: kpis.pendingAck, color: "text-[#FBBF24]" },
          { label: "Responding", val: kpis.responding, color: "text-[#38BDF8]" },
          { label: "Resolved", val: kpis.resolved, color: "text-[#34D399]" },
          { label: "Offline Sync", val: kpis.offline, color: "text-[#FBBF24]" },
          { label: "Active Buses", val: kpis.activeBuses, color: "text-[#34D399]" },
        ].map((k) => (
          <div key={k.label} className="glass-panel rounded-2xl p-3">
            <p className="text-[10px] uppercase tracking-wider text-[#64748B]">{k.label}</p>
            <p className={`mt-1 font-mono text-xl font-bold ${k.color}`}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* Main Split Grid: Map + Table on Left, Incident Detail Drawer on Right */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="space-y-6 lg:col-span-7">
          <DarkFleetMap
            buses={buses}
            routes={routes}
            incidents={incidents}
            selectedIncidentId={selectedId}
            onSelectIncident={(id) => setSelectedId(id)}
          />

          {/* Filters & Incident Table */}
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  value={search}
                  onChange={(e) => {
                    setPage(1);
                    setSearch(e.target.value);
                  }}
                  placeholder="Search code, location, description..."
                  className="w-full rounded-xl border border-[#253244] bg-[#07090D] pl-9 pr-3 py-2 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                className="rounded-xl border border-[#253244] bg-[#07090D] px-2.5 py-2 text-xs text-[#F8FAFC]"
              >
                <option value="ALL">All Statuses</option>
                {INCIDENT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={severityFilter}
                onChange={(e) => {
                  setPage(1);
                  setSeverityFilter(e.target.value);
                }}
                className="rounded-xl border border-[#253244] bg-[#07090D] px-2.5 py-2 text-xs text-[#F8FAFC]"
              >
                <option value="ALL">All Severities</option>
                {INCIDENT_SEVERITIES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setPage(1);
                  setCategoryFilter(e.target.value);
                }}
                className="rounded-xl border border-[#253244] bg-[#07090D] px-2.5 py-2 text-xs text-[#F8FAFC]"
              >
                <option value="ALL">All Categories</option>
                {INCIDENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_META[c].shortLabel}</option>
                ))}
              </select>

              <button
                onClick={() =>
                  exportToCsv(
                    "bussos-incidents.csv",
                    incidents.map((i) => ({
                      code: i.code,
                      category: i.category,
                      severity: i.severity,
                      status: i.status,
                      bus: i.bus?.busNumber || "",
                      route: i.route?.routeNumber || "",
                      location: i.locationLabel,
                      offlineCaptured: i.capturedOffline,
                      createdAt: i.createdAt,
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#253244] bg-[#182231] px-3 py-2 text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8]"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#253244] text-[10px] uppercase text-[#64748B]">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2 pr-3">Bus / Route</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#253244]/60">
                  {incidents.map((inc) => (
                    <tr
                      key={inc.id}
                      onClick={() => setSelectedId(inc.id)}
                      className={`cursor-pointer transition ${
                        selectedId === inc.id ? "bg-[#182231]" : "hover:bg-[#111824]"
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#F8FAFC]">
                        {inc.code}
                        {inc.capturedOffline && (
                          <span className="ml-1.5 rounded bg-[#FBBF24]/15 px-1 py-0.5 text-[9px] text-[#FBBF24]">
                            OFFLINE
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-[#A1AAB8]">
                        {CATEGORY_META[inc.category]?.shortLabel || inc.category}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge tone={inc.severity === "CRITICAL" ? "red" : inc.severity === "HIGH" ? "amber" : "cyan"}>
                          {inc.severity}
                        </StatusBadge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#38BDF8]">
                        {inc.bus?.busNumber || "—"} {inc.route ? `· ${inc.route.routeNumber}` : ""}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge tone={STATUS_META[inc.status]?.tone || "neutral"}>
                          {inc.status}
                        </StatusBadge>
                      </td>
                      <td className="py-2.5 font-mono text-[#64748B]">{formatRelativeTime(inc.createdAt)}</td>
                    </tr>
                  ))}
                  {incidents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#64748B]">
                        No incidents match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs text-[#64748B]">
              <span>Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-[#253244] px-3 py-1 disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-[#253244] px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Detail & Operator Action Panel */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-5 space-y-5">
          {!activeDetail ? (
            <p className="py-12 text-center text-xs text-[#64748B]">
              Select an incident from the map or table to inspect details and dispatch actions.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253244] pb-3">
                <div>
                  <span className="font-mono text-base font-bold text-[#F8FAFC]">
                    {activeDetail.code}
                  </span>
                  {activeDetail.isDemoData && (
                    <span className="ml-2 rounded bg-[#FBBF24]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#FBBF24]">
                      DEMO RECORD
                    </span>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <StatusBadge tone={activeDetail.severity === "CRITICAL" ? "red" : "amber"}>
                    {activeDetail.severity}
                  </StatusBadge>
                  <StatusBadge tone={STATUS_META[activeDetail.status]?.tone || "neutral"}>
                    {activeDetail.status}
                  </StatusBadge>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-sm font-semibold text-[#38BDF8]">
                  {CATEGORY_META[activeDetail.category]?.label || activeDetail.category}
                </p>
                <p className="leading-relaxed text-[#F8FAFC]">{activeDetail.description}</p>
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#253244] bg-[#07090D] p-3 text-[11px] text-[#A1AAB8]">
                  <div>
                    <span className="text-[#64748B] block">Reporter</span>
                    {activeDetail.reporter?.name || "Unknown"}
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Vehicle / Route</span>
                    {activeDetail.bus?.busNumber || "N/A"} · {activeDetail.route?.routeNumber || "N/A"}
                  </div>
                  <div className="col-span-2 flex items-center gap-1 pt-1">
                    <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>{activeDetail.locationLabel}</span>
                  </div>
                </div>
              </div>

              {/* Operator Controls */}
              <div className="space-y-3 border-t border-[#253244] pt-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                  OPERATOR DISPATCH ACTIONS
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={actionBusy}
                    onClick={() => runAction("ACKNOWLEDGE")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledge
                  </button>
                  <button
                    disabled={actionBusy}
                    onClick={() => runAction("ESCALATE")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FF4D5A]/50 bg-[#E63946]/15 py-2 text-xs font-semibold text-[#FF4D5A] hover:bg-[#E63946]/25"
                  >
                    <AlertOctagon className="h-3.5 w-3.5" /> Escalate Critical
                  </button>
                  <button
                    disabled={actionBusy}
                    onClick={() => runAction("RESOLVE")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#34D399]/40 bg-[#34D399]/15 py-2 text-xs font-semibold text-[#34D399] hover:bg-[#34D399]/25"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" /> Resolve
                  </button>
                  <button
                    disabled={actionBusy}
                    onClick={() => runAction("CLOSE")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#253244] bg-[#182231] py-2 text-xs font-semibold text-[#A1AAB8] hover:text-[#F8FAFC]"
                  >
                    Close Case
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    value={responseUnit}
                    onChange={(e) => setResponseUnit(e.target.value)}
                    placeholder="Response unit name"
                    className="flex-1 rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                  <button
                    disabled={actionBusy}
                    onClick={() => runAction("ASSIGN")}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#FBBF24] px-3 py-2 text-xs font-bold text-[#07090D]"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Assign
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    value={operatorNote}
                    onChange={(e) => setOperatorNote(e.target.value)}
                    placeholder="Add internal operator note..."
                    className="flex-1 rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                  <button
                    disabled={actionBusy || !operatorNote.trim()}
                    onClick={() => runAction("ADD_NOTE")}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#253244] bg-[#182231] px-3 py-2 text-xs font-semibold text-[#F8FAFC] disabled:opacity-40"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" /> Note
                  </button>
                </div>
              </div>

              {/* Timeline & Audit History */}
              <div className="space-y-2 border-t border-[#253244] pt-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                  INCIDENT TIMELINE
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {activeDetail.timeline?.map((ev) => (
                    <div
                      key={ev.id}
                      className={`rounded-xl border p-2.5 text-xs ${
                        ev.isInternal
                          ? "border-[#FBBF24]/30 bg-[#FBBF24]/[0.06]"
                          : "border-[#253244] bg-[#07090D]"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                        <span className="font-semibold text-[#38BDF8]">
                          {ev.actorLabel} {ev.isInternal ? "(INTERNAL)" : ""}
                        </span>
                        <span>{formatRelativeTime(ev.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-[#A1AAB8]">{ev.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}

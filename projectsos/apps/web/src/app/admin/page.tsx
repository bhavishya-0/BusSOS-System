"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { USER_ROLES, type UserRole } from "@bussos/shared";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Bus, Download, Map, Plus, Settings, Shield, Trash2, Users } from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { exportToCsv, formatRelativeTime } from "@/lib/utils";

const PIE_COLORS = ["#FF4D5A", "#FBBF24", "#38BDF8", "#34D399", "#A78BFA", "#F472B6"];

export default function AdminPage() {
  const { user, loading } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"analytics" | "fleet" | "routes" | "users" | "audit">("analytics");
  const [days, setDays] = useState(30);
  const [analytics, setAnalytics] = useState<{
    summary: Record<string, number | boolean>;
    byCategory: Array<{ name: string; value: number }>;
    bySeverity: Array<{ name: string; value: number }>;
    byRoute: Array<{ route: string; incidents: number; offline: number }>;
    hotspots: Array<{ location: string; count: number; critical: number }>;
  } | null>(null);

  const [buses, setBuses] = useState<Array<{ id: string; busNumber: string; registrationNumber: string; status: string; capacity: number; route?: { routeNumber: string } | null }>>([]);
  const [routes, setRoutes] = useState<Array<{ id: string; routeNumber: string; name: string; origin: string; destination: string; stops: Array<{ id: string; name: string; sequence: number; deadZoneRisk: string }> }>>([]);
  const [usersList, setUsersList] = useState<Array<{ id: string; name: string; email: string; role: UserRole; isActive: boolean; isDemo: boolean }>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actorEmail?: string | null; actorRole?: string | null; action: string; resource: string; createdAt: string }>>([]);
  const [settings, setSettings] = useState<Array<{ key: string; value: string; description?: string | null }>>([]);

  // Forms
  const [busNumber, setBusNumber] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [busRouteId, setBusRouteId] = useState("");

  const [routeNumber, setRouteNumber] = useState("");
  const [routeName, setRouteName] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");

  const [stopRouteId, setStopRouteId] = useState("");
  const [stopName, setStopName] = useState("");
  const [stopSeq, setStopSeq] = useState(1);
  const [stopRisk, setStopRisk] = useState<"LOW" | "MODERATE" | "HIGH">("LOW");

  const loadAll = useCallback(async () => {
    if (!user || !["ADMIN", "OPERATOR"].includes(user.role)) return;

    const [aRes, bRes, rRes, auditRes] = await Promise.all([
      fetch(`/api/analytics?days=${days}`),
      fetch("/api/buses"),
      fetch("/api/routes"),
      fetch("/api/audit-logs"),
    ]);

    if (aRes.ok) setAnalytics(await aRes.json());
    if (bRes.ok) {
      const bData = await bRes.json();
      setBuses(bData.buses ?? []);
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setRoutes(rData.routes ?? []);
      if (!stopRouteId && rData.routes?.length) setStopRouteId(rData.routes[0].id);
    }
    if (auditRes.ok) {
      const lData = await auditRes.json();
      setAuditLogs(lData.logs ?? []);
    }

    if (user.role === "ADMIN") {
      const [uRes, sRes] = await Promise.all([fetch("/api/users"), fetch("/api/settings")]);
      if (uRes.ok) {
        const uData = await uRes.json();
        setUsersList(uData.users ?? []);
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        setSettings(sData.settings ?? []);
      }
    }
  }, [days, stopRouteId, user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const createBus = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/buses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ busNumber, registrationNumber: regNumber, routeId: busRouteId || null }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: "Create bus failed", description: data.error, tone: "error" });
      return;
    }
    setBusNumber("");
    setRegNumber("");
    pushToast({ title: `Created ${data.bus.busNumber}`, tone: "success" });
    loadAll();
  };

  const deleteBus = async (id: string) => {
    await fetch(`/api/buses/${id}`, { method: "DELETE" });
    pushToast({ title: "Bus removed", tone: "info" });
    loadAll();
  };

  const createRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        routeNumber,
        name: routeName,
        origin,
        destination,
        coordinates: [
          { lat: 37.7749, lng: -122.4194 },
          { lat: 37.7897, lng: -122.4014 },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: "Create route failed", description: data.error, tone: "error" });
      return;
    }
    setRouteNumber("");
    setRouteName("");
    setOrigin("");
    setDestination("");
    pushToast({ title: `Created Route ${data.route.routeNumber}`, tone: "success" });
    loadAll();
  };

  const createStop = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/stops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        routeId: stopRouteId,
        name: stopName,
        sequence: Number(stopSeq),
        latitude: 37.78,
        longitude: -122.41,
        deadZoneRisk: stopRisk,
      }),
    });
    if (res.ok) {
      setStopName("");
      pushToast({ title: "Stop added", tone: "success" });
      loadAll();
    }
  };

  const updateUserRole = async (userId: string, role: UserRole, isActive: boolean) => {
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role, isActive }),
    });
    if (res.ok) {
      pushToast({ title: "User role updated", tone: "success" });
      loadAll();
    }
  };

  const updateSetting = async (key: string, value: string) => {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (res.ok) {
      pushToast({ title: `Updated ${key}`, tone: "success" });
      loadAll();
    }
  };

  if (loading) {
    return (
      <AppShell title="Admin & Safety Analytics">
        <div className="h-72 animate-pulse rounded-3xl bg-[#111824]" />
      </AppShell>
    );
  }

  if (!user || !["ADMIN", "OPERATOR"].includes(user.role)) {
    return (
      <AppShell title="Admin & Safety Analytics">
        <div className="glass-panel mx-auto max-w-lg rounded-3xl p-8 text-center space-y-4">
          <Shield className="mx-auto h-10 w-10 text-[#FBBF24]" />
          <h2 className="font-display text-xl font-bold">Admin / Operator Access Required</h2>
          <p className="text-sm text-[#A1AAB8]">
            Sign in with an Administrator or Operator account to view analytics, fleet management,
            and audit logs.
          </p>
          <Link href="/login" className="inline-block rounded-xl bg-[#38BDF8] px-6 py-2.5 text-xs font-bold text-[#07090D]">
            Sign In / Admin Demo
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Analytics & Fleet Administration"
      subtitle="PostgreSQL safety intelligence, fleet CRUD, route dead-zone mapping, RBAC, and audit logs"
    >
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: "analytics", label: "Safety Analytics", icon: BarChart3 },
          { id: "fleet", label: "Fleet Buses", icon: Bus },
          { id: "routes", label: "Routes & Stops", icon: Map },
          ...(user.role === "ADMIN" ? [{ id: "users", label: "Users & Roles", icon: Users }] : []),
          { id: "audit", label: "Audit Logs & Config", icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                tab === t.id
                  ? "border border-[#38BDF8]/50 bg-[#182231] text-[#F8FAFC]"
                  : "border border-[#253244] bg-[#0B1018] text-[#A1AAB8] hover:text-[#F8FAFC]"
              }`}
            >
              <Icon className="h-4 w-4 text-[#38BDF8]" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ANALYTICS TAB */}
      {tab === "analytics" && analytics && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {Boolean(analytics.summary.includesDemoData) && (
                <StatusBadge tone="amber">
                  Includes {String(analytics.summary.demoRecordsCount)} Seeded Demo Incidents
                </StatusBadge>
              )}
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="rounded-xl border border-[#253244] bg-[#111824] px-3 py-1.5 text-xs text-[#F8FAFC]"
              >
                <option value={7}>Last 7 Days</option>
                <option value={30}>Last 30 Days</option>
                <option value={90}>Last 90 Days</option>
              </select>
            </div>
            <button
              onClick={() => exportToCsv("bussos-route-analytics.csv", analytics.byRoute)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#253244] bg-[#182231] px-4 py-2 text-xs font-semibold text-[#38BDF8]"
            >
              <Download className="h-3.5 w-3.5" /> Export Route CSV
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Total Incidents", val: analytics.summary.totalIncidents },
              { label: "Offline Captured", val: analytics.summary.offlineIncidents },
              { label: "Avg Ack Time", val: `${analytics.summary.avgAckTimeSec}s` },
              { label: "Avg Resolution", val: `${analytics.summary.avgResolutionTimeSec}s` },
              { label: "Sync Success", val: `${analytics.summary.syncSuccessRate}%` },
            ].map((k) => (
              <div key={k.label} className="glass-panel rounded-2xl p-4">
                <p className="text-[10px] uppercase text-[#64748B]">{k.label}</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#F8FAFC]">{String(k.val)}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="glass-panel rounded-3xl p-6 lg:col-span-7">
              <h3 className="font-display text-base font-bold mb-4">Incidents &amp; Offline Captures by Route</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.byRoute}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#253244" />
                    <XAxis dataKey="route" stroke="#64748B" fontSize={12} />
                    <YAxis stroke="#64748B" fontSize={12} />
                    <Tooltip contentStyle={{ backgroundColor: "#111824", borderColor: "#253244" }} />
                    <Bar dataKey="incidents" name="Total Incidents" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="offline" name="Captured Offline" fill="#FBBF24" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-6 lg:col-span-5">
              <h3 className="font-display text-base font-bold mb-4">Category Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analytics.byCategory} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85}>
                      {analytics.byCategory.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: "#111824", borderColor: "#253244" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6">
            <h3 className="font-display text-base font-bold mb-3">Corridor Incident Hotspots</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {analytics.hotspots.map((h) => (
                <div key={h.location} className="rounded-xl border border-[#253244] bg-[#07090D] p-3 text-xs">
                  <p className="font-semibold text-[#F8FAFC] truncate">{h.location}</p>
                  <p className="mt-1 font-mono text-[#A1AAB8]">
                    {h.count} incidents · <span className="text-[#FF4D5A]">{h.critical} critical</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FLEET TAB */}
      {tab === "fleet" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {user.role === "ADMIN" && (
            <form onSubmit={createBus} className="glass-panel rounded-3xl p-6 lg:col-span-4 space-y-4">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#38BDF8]" /> Register New Bus
              </h3>
              <input required value={busNumber} onChange={(e) => setBusNumber(e.target.value)} placeholder="Bus Number (e.g. BUS-612)" className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2.5 text-xs" />
              <input required value={regNumber} onChange={(e) => setRegNumber(e.target.value)} placeholder="Registration (e.g. CA-MT-6120)" className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2.5 text-xs" />
              <select value={busRouteId} onChange={(e) => setBusRouteId(e.target.value)} className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2.5 text-xs">
                <option value="">Assign Route (Optional)</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>{r.routeNumber} · {r.name}</option>
                ))}
              </select>
              <button type="submit" className="w-full rounded-xl bg-[#38BDF8] py-2.5 text-xs font-bold text-[#07090D]">
                Create Bus
              </button>
            </form>
          )}

          <div className="glass-panel rounded-3xl p-6 lg:col-span-8">
            <h3 className="font-display text-lg font-bold mb-4">Active Fleet ({buses.length})</h3>
            <div className="space-y-2.5">
              {buses.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-2xl border border-[#253244] bg-[#07090D] p-3.5 text-xs">
                  <div>
                    <p className="font-mono font-bold text-[#F8FAFC]">
                      {b.busNumber} <span className="text-[#64748B]">({b.registrationNumber})</span>
                    </p>
                    <p className="text-[#A1AAB8]">Route: {b.route?.routeNumber || "Unassigned"} · Capacity: {b.capacity}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge tone={b.status === "EMERGENCY" ? "red" : b.status === "BREAKDOWN" ? "amber" : "green"}>
                      {b.status}
                    </StatusBadge>
                    {user.role === "ADMIN" && (
                      <button onClick={() => deleteBus(b.id)} className="text-[#64748B] hover:text-[#FF4D5A]" aria-label="Delete bus">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ROUTES & STOPS TAB */}
      {tab === "routes" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {user.role === "ADMIN" && (
            <div className="space-y-6 lg:col-span-5">
              <form onSubmit={createRoute} className="glass-panel rounded-3xl p-6 space-y-3">
                <h3 className="font-display text-base font-bold">Add Transit Route</h3>
                <input required value={routeNumber} onChange={(e) => setRouteNumber(e.target.value)} placeholder="Route # (e.g. R-410)" className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
                <input required value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="Corridor Name" className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
                <div className="grid grid-cols-2 gap-2">
                  <input required value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Origin" className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
                  <input required value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Destination" className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
                </div>
                <button type="submit" className="w-full rounded-xl bg-[#38BDF8] py-2 text-xs font-bold text-[#07090D]">Create Route</button>
              </form>

              <form onSubmit={createStop} className="glass-panel rounded-3xl p-6 space-y-3">
                <h3 className="font-display text-base font-bold">Add Route Stop</h3>
                <select value={stopRouteId} onChange={(e) => setStopRouteId(e.target.value)} className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs">
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>{r.routeNumber} · {r.name}</option>
                  ))}
                </select>
                <input required value={stopName} onChange={(e) => setStopName(e.target.value)} placeholder="Stop Name" className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min={1} value={stopSeq} onChange={(e) => setStopSeq(Number(e.target.value))} className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs" />
                  <select value={stopRisk} onChange={(e) => setStopRisk(e.target.value as "LOW" | "MODERATE" | "HIGH")} className="rounded-xl border border-[#253244] bg-[#07090D] px-3 py-2 text-xs">
                    <option value="LOW">LOW Dead-Zone Risk</option>
                    <option value="MODERATE">MODERATE Risk</option>
                    <option value="HIGH">HIGH Dead-Zone Risk</option>
                  </select>
                </div>
                <button type="submit" className="w-full rounded-xl border border-[#38BDF8]/40 bg-[#182231] py-2 text-xs font-semibold">Add Stop</button>
              </form>
            </div>
          )}

          <div className="glass-panel rounded-3xl p-6 lg:col-span-7 space-y-4">
            <h3 className="font-display text-lg font-bold">Configured Corridors ({routes.length})</h3>
            {routes.map((r) => (
              <div key={r.id} className="rounded-2xl border border-[#253244] bg-[#07090D] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#38BDF8]">{r.routeNumber} · {r.name}</span>
                  <span className="text-[11px] text-[#64748B]">{r.origin} → {r.destination}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.stops.map((s) => (
                    <span
                      key={s.id}
                      className={`rounded-lg border px-2 py-1 text-[10px] font-mono ${
                        s.deadZoneRisk === "HIGH"
                          ? "border-[#FF4D5A]/40 bg-[#E63946]/10 text-[#FF4D5A]"
                          : "border-[#253244] bg-[#111824] text-[#A1AAB8]"
                      }`}
                    >
                      #{s.sequence} {s.name} ({s.deadZoneRisk})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* USERS & ROLES TAB */}
      {tab === "users" && user.role === "ADMIN" && (
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold">User &amp; Role Access Management</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#253244] text-[10px] uppercase text-[#64748B]">
                <tr>
                  <th className="py-2">User</th>
                  <th className="py-2">Email</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#253244]/60">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 font-semibold text-[#F8FAFC]">
                      {u.name} {u.isDemo && <span className="text-[10px] text-[#FBBF24]">(DEMO)</span>}
                    </td>
                    <td className="py-2.5 font-mono text-[#A1AAB8]">{u.email}</td>
                    <td className="py-2.5">
                      <select
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserRole, u.isActive)}
                        className="rounded-lg border border-[#253244] bg-[#07090D] px-2 py-1 text-xs"
                      >
                        {USER_ROLES.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5">
                      <button
                        onClick={() => updateUserRole(u.id, u.role, !u.isActive)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          u.isActive ? "bg-[#34D399]/15 text-[#34D399]" : "bg-[#E63946]/15 text-[#FF4D5A]"
                        }`}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AUDIT & SYSTEM SETTINGS TAB */}
      {tab === "audit" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="glass-panel rounded-3xl p-6 lg:col-span-7 space-y-3">
            <h3 className="font-display text-lg font-bold">Security &amp; Operations Audit Trail</h3>
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="rounded-xl border border-[#253244] bg-[#07090D] p-3 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#38BDF8]">{log.action}</span>
                    <span className="ml-2 text-[#A1AAB8]">on {log.resource}</span>
                    <p className="text-[11px] text-[#64748B]">
                      Actor: {log.actorEmail || "system"} ({log.actorRole || "SYSTEM"})
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-[#64748B]">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {user.role === "ADMIN" && (
            <div className="glass-panel rounded-3xl p-6 lg:col-span-5 space-y-3">
              <h3 className="font-display text-lg font-bold">System Configuration</h3>
              {settings.map((s) => (
                <div key={s.key} className="rounded-xl border border-[#253244] bg-[#07090D] p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#F8FAFC]">{s.key}</span>
                    <input
                      defaultValue={s.value}
                      onBlur={(e) => {
                        if (e.target.value !== s.value) updateSetting(s.key, e.target.value);
                      }}
                      className="w-24 rounded-lg border border-[#253244] bg-[#111824] px-2 py-1 text-right font-mono text-[#38BDF8]"
                    />
                  </div>
                  {s.description && <p className="text-[11px] text-[#64748B]">{s.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

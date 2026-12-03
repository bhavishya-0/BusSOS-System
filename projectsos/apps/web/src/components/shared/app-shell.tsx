"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Bus,
  ChevronRight,
  LogOut,
  Menu,
  Radio,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useConnectivity } from "@/components/providers/connectivity-provider";
import { BusSosLogo } from "./bussos-logo";
import { StatusBadge } from "./status-badge";
import { cn, formatRelativeTime } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  severity: string;
  isRead: boolean;
  isSimulated: boolean;
  createdAt: string;
}

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const { effectiveMode, offlineQueue, isSyncing } = useConnectivity();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const pendingOfflineCount = offlineQueue.filter((i) =>
    ["SAVED_ON_DEVICE", "WAITING_FOR_CONNECTION", "FAILED", "SENDING"].includes(i.queueState)
  ).length;

  useEffect(() => {
    if (!user) return;
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setNotifications(d.notifications ?? []);
          setUnreadCount(d.unreadCount ?? 0);
        }
      })
      .catch(() => undefined);
  }, [user, pathname]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => undefined);
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const navItems = [
    { href: "/passenger", label: "Passenger SOS", icon: ShieldAlert, roles: ["PASSENGER", "DRIVER", "OPERATOR", "ADMIN"] },
    { href: "/driver", label: "Driver Console", icon: Bus, roles: ["DRIVER", "OPERATOR", "ADMIN"] },
    { href: "/control-room", label: "Control Room", icon: Radio, roles: ["OPERATOR", "ADMIN"] },
    { href: "/diagnostics", label: "Connectivity Lab", icon: Activity, roles: ["PASSENGER", "DRIVER", "OPERATOR", "ADMIN"] },
    { href: "/admin", label: "Admin & Analytics", icon: Settings, roles: ["ADMIN", "OPERATOR"] },
    { href: "/api-docs", label: "API Docs", icon: ShieldCheck, roles: ["PASSENGER", "DRIVER", "OPERATOR", "ADMIN"] },
  ].filter((item) => !user || item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-[#07090D] text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#253244] lg:bg-[#0B1018]">
        <div className="flex h-16 items-center justify-between border-b border-[#253244] px-5">
          <Link href="/" aria-label="BusSOS Landing">
            <BusSosLogo showTagline />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "border border-[#38BDF8]/30 bg-[#182231] text-[#F8FAFC]"
                    : "text-[#A1AAB8] hover:bg-[#111824] hover:text-[#F8FAFC]"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={cn("h-4 w-4", active ? "text-[#38BDF8]" : "text-[#64748B]")} />
                  {item.label}
                </span>
                {active && <ChevronRight className="h-3.5 w-3.5 text-[#38BDF8]" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#253244] p-4 space-y-3">
          {user ? (
            <div className="rounded-xl border border-[#253244] bg-[#111824] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-[#F8FAFC]">{user.name}</span>
                <StatusBadge tone={user.role === "ADMIN" ? "amber" : user.role === "OPERATOR" ? "cyan" : "green"}>
                  {user.role}
                </StatusBadge>
              </div>
              <p className="mt-1 truncate text-[11px] text-[#64748B]">{user.email}</p>
              {user.isDemo && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#FBBF24]">
                  <UserCheck className="h-3 w-3" /> Demo Session Active
                </p>
              )}
              <button
                onClick={async () => {
                  await logout();
                  router.push("/login");
                }}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#253244] bg-[#182231] px-2.5 py-1.5 text-xs text-[#A1AAB8] hover:border-[#E63946]/50 hover:text-[#FF4D5A] transition"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex w-full items-center justify-center rounded-xl bg-[#E63946] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF4D5A]"
            >
              Sign In / Demo Access
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#253244] bg-[#07090D]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#253244] bg-[#111824] p-2 text-[#A1AAB8] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold text-[#F8FAFC] sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-[#64748B] sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {pendingOfflineCount > 0 && (
              <Link href="/diagnostics">
                <StatusBadge tone="amber" pulse>
                  {isSyncing ? "Syncing..." : `${pendingOfflineCount} Queued Offline`}
                </StatusBadge>
              </Link>
            )}

            <StatusBadge
              tone={
                effectiveMode === "OFFLINE"
                  ? "red"
                  : effectiveMode === "WEAK"
                  ? "amber"
                  : "green"
              }
              pulse={effectiveMode !== "CONNECTED"}
            >
              {effectiveMode === "OFFLINE" ? (
                <WifiOff className="h-3 w-3" />
              ) : (
                <Wifi className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">{effectiveMode}</span>
            </StatusBadge>

            {user && (
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative rounded-xl border border-[#253244] bg-[#111824] p-2 text-[#A1AAB8] hover:border-[#38BDF8]/40 hover:text-[#F8FAFC]"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E63946] px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#253244] bg-[#111824] p-3 shadow-2xl z-50">
                    <div className="flex items-center justify-between border-b border-[#253244] pb-2">
                      <span className="text-xs font-semibold text-[#F8FAFC]">Notifications</span>
                      <button
                        onClick={markAllRead}
                        className="text-[11px] text-[#38BDF8] hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-[#64748B]">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={cn(
                              "rounded-xl border p-2.5 text-xs",
                              n.isRead
                                ? "border-[#253244]/60 bg-[#0B1018]/50 text-[#A1AAB8]"
                                : "border-[#38BDF8]/30 bg-[#182231] text-[#F8FAFC]"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold">{n.title}</span>
                              <span className="text-[10px] text-[#64748B]">
                                {formatRelativeTime(n.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-[#A1AAB8]">{n.body}</p>
                            {n.isSimulated && (
                              <span className="mt-1 inline-block text-[10px] text-[#FBBF24]">
                                Simulated External Dispatch
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col border-r border-[#253244] bg-[#0B1018] p-4">
            <div className="flex items-center justify-between pb-4 border-b border-[#253244]">
              <BusSosLogo />
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-[#A1AAB8]"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                      active ? "bg-[#182231] text-[#F8FAFC]" : "text-[#A1AAB8]"
                    )}
                  >
                    <Icon className="h-4 w-4 text-[#38BDF8]" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            {user && (
              <button
                onClick={async () => {
                  await logout();
                  setMobileOpen(false);
                  router.push("/login");
                }}
                className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-[#253244] bg-[#111824] py-2.5 text-xs text-[#FF4D5A]"
              >
                <LogOut className="h-4 w-4" /> Sign Out ({user.role})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

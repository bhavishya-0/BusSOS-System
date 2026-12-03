"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { UserRole } from "@bussos/shared";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: UserRole;
  isDemo: boolean;
  passengerProfile?: {
    preferredBusId?: string | null;
    preferredRouteId?: string | null;
    shareLocationByDefault: boolean;
    allowAnonymousReports: boolean;
    notificationEmail: boolean;
    notificationBrowser: boolean;
    notificationSms: boolean;
  } | null;
  driverProfile?: {
    id: string;
    licenseNumber: string;
    badgeCode: string;
    yearsService: number;
    shiftStatus: string;
    busAssignments?: Array<{
      id: string;
      busId: string;
      shiftName: string;
      bus: {
        id: string;
        busNumber: string;
        registrationNumber: string;
        status: string;
        latitude: number;
        longitude: number;
        route?: { id: string; routeNumber: string; name: string; origin: string; destination: string } | null;
      };
    }>;
  } | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  demoLogin: (role: UserRole) => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } catch {
      // Offline fallback: retain last known user state in memory if network is down
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const demoLogin = useCallback(async (role: UserRole) => {
    const res = await fetch("/api/auth/demo-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Demo login failed");
    }
    await refreshUser();
    const meRes = await fetch("/api/auth/me", { cache: "no-store" });
    const meData = await meRes.json();
    return meData.user ?? null;
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, demoLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

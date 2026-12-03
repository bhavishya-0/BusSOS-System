"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { NetworkMode } from "@bussos/shared";
import {
  getAllOfflineIncidents,
  getSyncLogs,
  type OfflineIncidentRecord,
  type SyncLogEntry,
} from "@/lib/offline-db";
import {
  queueIncidentOffline,
  syncAllPendingIncidents,
  syncSingleRecord,
  type SyncOptions,
} from "@/lib/sync-engine";

interface NetworkInfoMeta {
  supported: boolean;
  effectiveType?: string;
  downlinkMbps?: number;
  rttMs?: number;
}

interface ConnectivityContextValue {
  browserOnline: boolean;
  simulatedMode: NetworkMode | null;
  effectiveMode: NetworkMode;
  isEffectivelyOnline: boolean;
  networkInfo: NetworkInfoMeta;
  lastConnectedAt: string | null;
  offlineQueue: OfflineIncidentRecord[];
  syncLogs: SyncLogEntry[];
  isSyncing: boolean;
  simulateApiFailure: boolean;
  simulateTimeout: boolean;
  setSimulatedMode: (mode: NetworkMode | null) => void;
  setSimulateApiFailure: (v: boolean) => void;
  setSimulateTimeout: (v: boolean) => void;
  refreshQueue: () => Promise<void>;
  submitIncidentResilient: (
    payload: Parameters<typeof queueIncidentOffline>[0]
  ) => Promise<{ mode: "ONLINE_SUBMITTED" | "SAVED_OFFLINE"; record: OfflineIncidentRecord; serverIncident?: Record<string, unknown> }>;
  syncNow: (opts?: SyncOptions) => Promise<void>;
  retryItem: (localId: string) => Promise<void>;
}

const ConnectivityContext = createContext<ConnectivityContextValue | null>(null);

export function ConnectivityProvider({ children }: { children: React.ReactNode }) {
  const [browserOnline, setBrowserOnline] = useState(true);
  const [simulatedMode, setSimulatedModeState] = useState<NetworkMode | null>(null);
  const [simulateApiFailure, setSimulateApiFailure] = useState(false);
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [lastConnectedAt, setLastConnectedAt] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflineIncidentRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfoMeta>({ supported: false });
  const syncingRef = useRef(false);

  const effectiveMode: NetworkMode = simulatedMode ?? (browserOnline ? "CONNECTED" : "OFFLINE");
  const isEffectivelyOnline = effectiveMode !== "OFFLINE";

  const refreshQueue = useCallback(async () => {
    try {
      const [items, logs] = await Promise.all([getAllOfflineIncidents(), getSyncLogs()]);
      setOfflineQueue(items);
      setSyncLogs(logs);
    } catch {
      // IndexedDB unavailable in restricted mode
    }
  }, []);

  const syncNow = useCallback(
    async (opts?: SyncOptions) => {
      if (syncingRef.current) return;
      if (!isEffectivelyOnline) return;
      syncingRef.current = true;
      setIsSyncing(true);
      try {
        await syncAllPendingIncidents({
          simulateFailure: opts?.simulateFailure ?? simulateApiFailure,
          simulateTimeout: opts?.simulateTimeout ?? simulateTimeout,
          forceManual: opts?.forceManual,
        });
        await refreshQueue();
      } finally {
        syncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [isEffectivelyOnline, refreshQueue, simulateApiFailure, simulateTimeout]
  );

  const retryItem = useCallback(
    async (localId: string) => {
      if (!isEffectivelyOnline) return;
      const item = offlineQueue.find((q) => q.localId === localId);
      if (!item) return;
      setIsSyncing(true);
      try {
        await syncSingleRecord(item, {
          simulateFailure: simulateApiFailure,
          simulateTimeout: simulateTimeout,
          forceManual: true,
        });
        await refreshQueue();
      } finally {
        setIsSyncing(false);
      }
    },
    [isEffectivelyOnline, offlineQueue, refreshQueue, simulateApiFailure, simulateTimeout]
  );

  const setSimulatedMode = useCallback(
    (mode: NetworkMode | null) => {
      setSimulatedModeState(mode);
      if (mode === "RESTORED" || mode === null) {
        setLastConnectedAt(new Date().toISOString());
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    setBrowserOnline(navigator.onLine);
    if (navigator.onLine) {
      setLastConnectedAt(new Date().toISOString());
    }

    const readNetworkApi = () => {
      const nav = navigator as Navigator & {
        connection?: { effectiveType?: string; downlink?: number; rtt?: number; addEventListener?: (e: string, fn: () => void) => void; removeEventListener?: (e: string, fn: () => void) => void };
      };
      if (nav.connection) {
        setNetworkInfo({
          supported: true,
          effectiveType: nav.connection.effectiveType,
          downlinkMbps: nav.connection.downlink,
          rttMs: nav.connection.rtt,
        });
      }
    };
    readNetworkApi();

    const handleOnline = () => {
      setBrowserOnline(true);
      setLastConnectedAt(new Date().toISOString());
    };
    const handleOffline = () => {
      setBrowserOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    refreshQueue();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshQueue]);

  // Auto-sync when connectivity is restored or online with pending items
  useEffect(() => {
    if (!isEffectivelyOnline) return;
    const hasPending = offlineQueue.some((i) =>
      ["SAVED_ON_DEVICE", "WAITING_FOR_CONNECTION", "FAILED"].includes(i.queueState)
    );
    if (hasPending) {
      const timer = setTimeout(() => {
        syncNow();
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [isEffectivelyOnline, offlineQueue, syncNow]);

  const submitIncidentResilient = useCallback(
    async (payload: Parameters<typeof queueIncidentOffline>[0]) => {
      // Always persist locally first for zero data loss if connection drops mid-flight
      const localRecord = await queueIncidentOffline(payload, isEffectivelyOnline);
      await refreshQueue();

      if (!isEffectivelyOnline) {
        return { mode: "SAVED_OFFLINE" as const, record: localRecord };
      }

      if (effectiveMode === "WEAK") {
        await new Promise((r) => setTimeout(r, 700));
      }

      const synced = await syncSingleRecord(localRecord, {
        simulateFailure: simulateApiFailure,
        simulateTimeout: simulateTimeout,
        forceManual: true,
      });
      await refreshQueue();

      if (synced.queueState === "SUBMITTED" || synced.queueState === "ACKNOWLEDGED") {
        return {
          mode: "ONLINE_SUBMITTED" as const,
          record: synced,
          serverIncident: { id: synced.serverIncidentId, code: synced.serverCode },
        };
      }

      return { mode: "SAVED_OFFLINE" as const, record: synced };
    },
    [effectiveMode, isEffectivelyOnline, refreshQueue, simulateApiFailure, simulateTimeout]
  );

  return (
    <ConnectivityContext.Provider
      value={{
        browserOnline,
        simulatedMode,
        effectiveMode,
        isEffectivelyOnline,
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
        refreshQueue,
        submitIncidentResilient,
        syncNow,
        retryItem,
      }}
    >
      {children}
    </ConnectivityContext.Provider>
  );
}

export function useConnectivity() {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) throw new Error("useConnectivity must be used within ConnectivityProvider");
  return ctx;
}

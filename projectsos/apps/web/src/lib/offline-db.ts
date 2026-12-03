import { openDB, type IDBPDatabase } from "idb";
import type { IncidentCategory, IncidentSeverity, SyncQueueState } from "@bussos/shared";

export interface OfflineIncidentRecord {
  localId: string;
  idempotencyKey: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  description: string;
  latitude: number | null;
  longitude: number | null;
  locationAccuracy: number | null;
  locationLabel: string;
  busId: string | null;
  routeId: string | null;
  isSos: boolean;
  isAnonymous: boolean;
  attachment: {
    fileName: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    sizeBytes: number;
    dataUrl: string;
  } | null;
  createdAt: string;
  queueState: SyncQueueState;
  retryCount: number;
  lastSyncAttempt: string | null;
  nextRetryAt: number | null;
  errorMessage: string | null;
  serverIncidentId: string | null;
  serverCode: string | null;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  localId: string;
  event: string;
  latencyMs?: number;
  detail: string;
}

const DB_NAME = "bussos_offline_db";
const DB_VERSION = 1;
const STORE_INCIDENTS = "offline_incidents";
const STORE_LOGS = "sync_logs";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("IndexedDB is only available in the browser"));
  }
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_INCIDENTS)) {
          const store = db.createObjectStore(STORE_INCIDENTS, { keyPath: "localId" });
          store.createIndex("queueState", "queueState");
          store.createIndex("idempotencyKey", "idempotencyKey", { unique: true });
        }
        if (!db.objectStoreNames.contains(STORE_LOGS)) {
          db.createObjectStore(STORE_LOGS, { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveOfflineIncident(record: OfflineIncidentRecord): Promise<OfflineIncidentRecord> {
  const db = await getDb();
  await db.put(STORE_INCIDENTS, record);
  return record;
}

export async function getAllOfflineIncidents(): Promise<OfflineIncidentRecord[]> {
  if (typeof window === "undefined") return [];
  const db = await getDb();
  const items = (await db.getAll(STORE_INCIDENTS)) as OfflineIncidentRecord[];
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPendingOfflineIncidents(): Promise<OfflineIncidentRecord[]> {
  const all = await getAllOfflineIncidents();
  return all.filter((item) =>
    ["SAVED_ON_DEVICE", "WAITING_FOR_CONNECTION", "FAILED"].includes(item.queueState)
  );
}

export async function updateOfflineIncident(
  localId: string,
  patch: Partial<OfflineIncidentRecord>
): Promise<OfflineIncidentRecord | null> {
  const db = await getDb();
  const existing = (await db.get(STORE_INCIDENTS, localId)) as OfflineIncidentRecord | undefined;
  if (!existing) return null;
  const updated = { ...existing, ...patch };
  await db.put(STORE_INCIDENTS, updated);
  return updated;
}

export async function deleteOfflineIncident(localId: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_INCIDENTS, localId);
}

export async function addSyncLog(entry: Omit<SyncLogEntry, "id" | "timestamp">): Promise<void> {
  if (typeof window === "undefined") return;
  const db = await getDb();
  await db.put(STORE_LOGS, {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
}

export async function getSyncLogs(): Promise<SyncLogEntry[]> {
  if (typeof window === "undefined") return [];
  const db = await getDb();
  const logs = (await db.getAll(STORE_LOGS)) as SyncLogEntry[];
  return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 40);
}

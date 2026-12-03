import {
  addSyncLog,
  getAllOfflineIncidents,
  saveOfflineIncident,
  updateOfflineIncident,
  type OfflineIncidentRecord,
} from "./offline-db";

export const MAX_SYNC_RETRIES = 5;

export function computeBackoffMs(retryCount: number): number {
  return Math.min(32_000, 2_000 * Math.pow(2, Math.max(0, retryCount)));
}

export interface SyncOptions {
  simulateFailure?: boolean;
  simulateTimeout?: boolean;
  forceManual?: boolean;
}

export async function queueIncidentOffline(
  input: Omit<
    OfflineIncidentRecord,
    | "localId"
    | "idempotencyKey"
    | "createdAt"
    | "queueState"
    | "retryCount"
    | "lastSyncAttempt"
    | "nextRetryAt"
    | "errorMessage"
    | "serverIncidentId"
    | "serverCode"
  >,
  isOnline: boolean
): Promise<OfflineIncidentRecord> {
  const localId = `loc-${crypto.randomUUID()}`;
  const idempotencyKey = `idem-${crypto.randomUUID()}`;
  const record: OfflineIncidentRecord = {
    ...input,
    localId,
    idempotencyKey,
    createdAt: new Date().toISOString(),
    queueState: isOnline ? "SAVED_ON_DEVICE" : "WAITING_FOR_CONNECTION",
    retryCount: 0,
    lastSyncAttempt: null,
    nextRetryAt: null,
    errorMessage: null,
    serverIncidentId: null,
    serverCode: null,
  };

  await saveOfflineIncident(record);
  await addSyncLog({
    localId,
    event: "SAVED_ON_DEVICE",
    detail: isOnline
      ? "Incident saved locally before transmission."
      : "Device offline — saved in IndexedDB queue (Waiting for connection).",
  });
  return record;
}

export async function syncSingleRecord(
  record: OfflineIncidentRecord,
  options: SyncOptions = {}
): Promise<OfflineIncidentRecord> {
  const nowMs = Date.now();
  if (!options.forceManual && record.retryCount >= MAX_SYNC_RETRIES) {
    return record;
  }
  if (!options.forceManual && record.nextRetryAt && record.nextRetryAt > nowMs) {
    return record;
  }

  await updateOfflineIncident(record.localId, {
    queueState: "SENDING",
    lastSyncAttempt: new Date().toISOString(),
    errorMessage: null,
  });

  const startedAt = performance.now();

  try {
    if (options.simulateTimeout) {
      await new Promise((r) => setTimeout(r, 900));
      throw new Error("Simulated network request timeout");
    }
    if (options.simulateFailure) {
      await new Promise((r) => setTimeout(r, 300));
      throw new Error("Simulated API 503 service unavailable");
    }

    const res = await fetch("/api/incidents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idempotencyKey: record.idempotencyKey,
        localId: record.localId,
        category: record.category,
        severity: record.severity,
        description: record.description,
        latitude: record.latitude,
        longitude: record.longitude,
        locationAccuracy: record.locationAccuracy,
        locationLabel: record.locationLabel,
        busId: record.busId,
        routeId: record.routeId,
        isSos: record.isSos,
        isAnonymous: record.isAnonymous,
        capturedOffline: true,
        clientCreatedAt: record.createdAt,
        attachment: record.attachment,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    const latencyMs = Math.round(performance.now() - startedAt);
    const serverStatus = data.incident?.status;
    const finalQueueState =
      serverStatus && ["ACKNOWLEDGED", "ASSIGNED", "RESPONDING", "RESOLVED", "CLOSED"].includes(serverStatus)
        ? "ACKNOWLEDGED"
        : "SUBMITTED";

    const updated = await updateOfflineIncident(record.localId, {
      queueState: finalQueueState,
      serverIncidentId: data.incident?.id ?? null,
      serverCode: data.incident?.code ?? null,
      nextRetryAt: null,
      errorMessage: null,
    });

    await addSyncLog({
      localId: record.localId,
      event: data.duplicate ? "IDEMPOTENT_REPLAY" : "SYNC_SUCCESS",
      latencyMs,
      detail: data.duplicate
        ? `Idempotency key matched existing ${data.incident?.code}; duplicate prevented.`
        : `Synchronized to server as ${data.incident?.code} in ${latencyMs}ms.`,
    });

    return updated ?? record;
  } catch (err) {
    const nextRetryCount = record.retryCount + 1;
    const backoff = computeBackoffMs(nextRetryCount);
    const message = err instanceof Error ? err.message : "Sync error";

    const failed = await updateOfflineIncident(record.localId, {
      queueState: "FAILED",
      retryCount: nextRetryCount,
      nextRetryAt: Date.now() + backoff,
      errorMessage: message,
    });

    await addSyncLog({
      localId: record.localId,
      event: "SYNC_FAILED",
      detail: `Attempt ${nextRetryCount}/${MAX_SYNC_RETRIES} failed: ${message}. Next backoff ${Math.round(backoff / 1000)}s.`,
    });

    return failed ?? record;
  }
}

export async function syncAllPendingIncidents(options: SyncOptions = {}) {
  const all = await getAllOfflineIncidents();
  const pending = all.filter((item) =>
    ["SAVED_ON_DEVICE", "WAITING_FOR_CONNECTION", "FAILED"].includes(item.queueState)
  );

  const results: OfflineIncidentRecord[] = [];
  for (const item of pending) {
    const res = await syncSingleRecord(item, options);
    results.push(res);
  }
  return results;
}

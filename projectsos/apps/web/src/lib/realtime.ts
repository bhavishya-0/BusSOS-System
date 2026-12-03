import { EventEmitter } from "node:events";

export type RealtimeEventType =
  | "incident:created"
  | "incident:updated"
  | "incident:escalated"
  | "incident:synced"
  | "bus:updated"
  | "notification:created";

export interface RealtimeMessage {
  id: string;
  type: RealtimeEventType;
  timestamp: string;
  payload: Record<string, unknown>;
}

const globalForRealtime = globalThis as unknown as {
  bussosEmitter?: EventEmitter;
  bussosRecentEvents?: RealtimeMessage[];
};

const emitter = globalForRealtime.bussosEmitter ?? new EventEmitter();
emitter.setMaxListeners(100);
if (!globalForRealtime.bussosEmitter) {
  globalForRealtime.bussosEmitter = emitter;
}

const recentEvents = globalForRealtime.bussosRecentEvents ?? [];
if (!globalForRealtime.bussosRecentEvents) {
  globalForRealtime.bussosRecentEvents = recentEvents;
}

export function emitRealtimeEvent(
  type: RealtimeEventType,
  payload: Record<string, unknown>
): RealtimeMessage {
  const msg: RealtimeMessage = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    timestamp: new Date().toISOString(),
    payload,
  };

  recentEvents.push(msg);
  if (recentEvents.length > 50) {
    recentEvents.shift();
  }

  emitter.emit("event", msg);
  return msg;
}

export function subscribeRealtime(
  listener: (msg: RealtimeMessage) => void
): () => void {
  emitter.on("event", listener);
  return () => {
    emitter.off("event", listener);
  };
}

export function getRecentEventsSince(sinceIso?: string): RealtimeMessage[] {
  if (!sinceIso) return recentEvents.slice(-15);
  return recentEvents.filter((e) => e.timestamp > sinceIso);
}

"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

export function useRealtimeChannel(onEvent: (eventType: string, payload?: unknown) => void) {
  const cbRef = useRef(onEvent);
  cbRef.current = onEvent;

  useEffect(() => {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
    if (socketUrl) {
      const socket = io(socketUrl, { withCredentials: true });
      const handler = (eventName: string) => (data: unknown) => cbRef.current(eventName, data);
      socket.on("incident:created", handler("incident:created"));
      socket.on("incident:updated", handler("incident:updated"));
      socket.on("incident:escalated", handler("incident:escalated"));
      socket.on("incident:synced", handler("incident:synced"));
      socket.on("bus:updated", handler("bus:updated"));
      return () => {
        socket.disconnect();
      };
    }

    // Vercel-compatible Server-Sent Events + polling fallback
    let closed = false;
    let source: EventSource | null = null;

    try {
      source = new EventSource("/api/events");
      const events = [
        "incident:created",
        "incident:updated",
        "incident:escalated",
        "incident:synced",
        "bus:updated",
      ];
      for (const ev of events) {
        source.addEventListener(ev, (e: MessageEvent) => {
          if (closed) return;
          try {
            cbRef.current(ev, JSON.parse(e.data));
          } catch {
            cbRef.current(ev);
          }
        });
      }
    } catch {
      // ignore SSE errors offline
    }

    // Cross-instance serverless polling fallback every 8s
    const pollTimer = setInterval(() => {
      if (!closed && typeof navigator !== "undefined" && navigator.onLine) {
        cbRef.current("poll:tick");
      }
    }, 8_000);

    return () => {
      closed = true;
      source?.close();
      clearInterval(pollTimer);
    };
  }, []);
}

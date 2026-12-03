"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/shared/app-shell";
import { StatusBadge } from "@/components/shared/status-badge";

export default function ApiDocsPage() {
  const [spec, setSpec] = useState<{
    info?: { title: string; version: string; description: string };
    paths?: Record<string, Record<string, { summary: string }>>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/docs")
      .then((r) => r.json())
      .then(setSpec)
      .catch(() => undefined);
  }, []);

  return (
    <AppShell
      title="BusSOS OpenAPI 3.0 Reference"
      subtitle="Live REST API endpoints served natively by Next.js Route Handlers (Vercel-ready)"
    >
      <div className="glass-panel rounded-3xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253244] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
              {spec?.info?.title || "BusSOS API"}
            </h2>
            <p className="mt-1 text-xs text-[#A1AAB8]">{spec?.info?.description}</p>
          </div>
          <a
            href="/api/docs"
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-[#38BDF8]/40 bg-[#182231] px-4 py-2 font-mono text-xs text-[#38BDF8]"
          >
            Download OpenAPI JSON →
          </a>
        </div>

        <div className="space-y-3">
          {spec?.paths &&
            Object.entries(spec.paths).map(([path, methods]) => (
              <div key={path} className="rounded-2xl border border-[#253244] bg-[#07090D] p-4 space-y-2">
                <p className="font-mono text-sm font-bold text-[#F8FAFC]">/api{path}</p>
                <div className="space-y-1.5">
                  {Object.entries(methods).map(([method, meta]) => (
                    <div key={method} className="flex flex-wrap items-center gap-3 text-xs">
                      <StatusBadge tone={method === "get" ? "cyan" : method === "post" ? "green" : "amber"}>
                        {method.toUpperCase()}
                      </StatusBadge>
                      <span className="text-[#A1AAB8]">{meta.summary}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </div>
    </AppShell>
  );
}

import React from "react";
import { cn } from "@/lib/utils";

export function BusSosLogo({
  className,
  showTagline = false,
}: {
  className?: string;
  showTagline?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#253244] bg-[#111824] shadow-inner">
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
          <rect x="6" y="7" width="24" height="20" rx="5" stroke="#F8FAFC" strokeWidth="1.8" />
          <rect x="9.5" y="10.5" width="17" height="7.5" rx="2" fill="#38BDF8" fillOpacity="0.22" stroke="#38BDF8" strokeWidth="1.3" />
          <circle cx="11.5" cy="22.5" r="1.8" fill="#E63946" />
          <circle cx="24.5" cy="22.5" r="1.8" fill="#E63946" />
        </svg>
        <span className="absolute -right-1 -top-1 flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4D5A] opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-[#E63946] ring-2 ring-[#07090D]" />
        </span>
      </div>
      <div className="leading-none">
        <div className="flex items-center gap-1.5 font-display text-lg font-bold tracking-tight text-[#F8FAFC]">
          <span>Bus</span>
          <span className="text-[#FF4D5A]">SOS</span>
        </div>
        {showTagline && (
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.18em] text-[#64748B]">
            Safety Telemetry
          </p>
        )}
      </div>
    </div>
  );
}

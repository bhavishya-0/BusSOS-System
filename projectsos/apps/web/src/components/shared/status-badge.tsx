import React from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "cyan" | "amber" | "red" | "green";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "border-[#253244] bg-[#182231]/70 text-[#A1AAB8]",
  cyan: "border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#38BDF8]",
  amber: "border-[#FBBF24]/35 bg-[#FBBF24]/10 text-[#FBBF24]",
  red: "border-[#E63946]/45 bg-[#E63946]/15 text-[#FF4D5A]",
  green: "border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]",
};

export function StatusBadge({
  children,
  tone = "neutral",
  pulse = false,
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        TONE_CLASSES[tone],
        className
      )}
    >
      {pulse && (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            tone === "red"
              ? "animate-pulse bg-[#FF4D5A]"
              : tone === "green"
              ? "bg-[#34D399]"
              : tone === "amber"
              ? "animate-pulse bg-[#FBBF24]"
              : "bg-[#38BDF8]"
          )}
        />
      )}
      {children}
    </span>
  );
}

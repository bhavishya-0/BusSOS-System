import React from "react";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { BusSosLogo } from "@/components/shared/bussos-logo";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#07090D] text-[#F8FAFC] flex flex-col items-center justify-center px-4 text-center">
      <BusSosLogo />
      <div className="mt-8 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FBBF24]">
        <WifiOff className="h-8 w-8" />
      </div>
      <h1 className="mt-6 font-display text-2xl font-bold">You Are Currently Offline</h1>
      <p className="mt-2 max-w-md text-sm text-[#A1AAB8]">
        BusSOS offline shell is active. Open the Passenger SOS workspace to record emergencies
        directly to your device&apos;s IndexedDB queue for automatic sync when signal returns.
      </p>
      <Link
        href="/passenger"
        className="mt-6 rounded-xl bg-[#E63946] px-6 py-3 text-sm font-semibold text-white hover:bg-[#FF4D5A]"
      >
        Open Offline Passenger SOS
      </Link>
    </div>
  );
}

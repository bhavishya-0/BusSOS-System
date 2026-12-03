import React from "react";
import Link from "next/link";
import { BusSosLogo } from "@/components/shared/bussos-logo";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#07090D] text-[#F8FAFC] px-4 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <BusSosLogo />
          <Link href="/" className="text-xs text-[#38BDF8] hover:underline">Back to Home</Link>
        </div>
        <h1 className="font-display text-3xl font-bold">Terms of Use &amp; Safety Disclaimer</h1>
        <div className="glass-panel rounded-3xl p-6 space-y-4 text-sm leading-relaxed text-[#A1AAB8]">
          <p>
            <strong className="text-[#F8FAFC]">Demo &amp; Simulation Notice:</strong> Unless
            deployed and connected by an authorized transit operator to live emergency dispatch
            endpoints, BusSOS demo modes and simulated SMS/email notifications do not contact real
            public emergency services (e.g., 911 / 112).
          </p>
          <p>
            <strong className="text-[#F8FAFC]">Offline Sync Integrity:</strong> Offline reports are
            only confirmed delivered once their state transitions from <em>Saved on Device</em> to{" "}
            <em>Submitted to Server</em> and <em>Acknowledged by Control Room</em>.
          </p>
        </div>
      </div>
    </div>
  );
}

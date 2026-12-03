import React from "react";
import Link from "next/link";
import { BusSosLogo } from "@/components/shared/bussos-logo";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#07090D] text-[#F8FAFC] px-4 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <BusSosLogo />
          <Link href="/" className="text-xs text-[#38BDF8] hover:underline">Back to Home</Link>
        </div>
        <h1 className="font-display text-3xl font-bold">Privacy &amp; Location Protection Policy</h1>
        <div className="glass-panel rounded-3xl p-6 space-y-4 text-sm leading-relaxed text-[#A1AAB8]">
          <p>
            <strong className="text-[#F8FAFC]">1. Just-In-Time Location Capture:</strong> BusSOS
            only requests GPS coordinates when you initiate an SOS, submit a safety incident, or
            explicitly enable location sharing. You can always report an incident without GPS.
          </p>
          <p>
            <strong className="text-[#F8FAFC]">2. Anonymous Reporting:</strong> When anonymous
            reporting is enabled on a report, your name, email, and phone number are masked from
            Control Room displays while preserving incident telemetry.
          </p>
          <p>
            <strong className="text-[#F8FAFC]">3. Offline Storage Transparency:</strong> Reports
            captured offline remain encrypted-at-rest by your browser&apos;s IndexedDB sandbox
            under status <em>Saved on Device</em> until synchronized.
          </p>
          <p>
            <strong className="text-[#F8FAFC]">4. Audit Accountability:</strong> Operator and
            administrator access to sensitive incident logs is recorded in immutable audit logs.
          </p>
        </div>
      </div>
    </div>
  );
}

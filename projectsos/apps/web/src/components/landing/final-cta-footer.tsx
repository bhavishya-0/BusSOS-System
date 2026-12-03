import React from "react";
import Link from "next/link";
import { ArrowRight, Radio, ShieldAlert } from "lucide-react";
import { BusSosLogo } from "@/components/shared/bussos-logo";

export function FinalCtaFooter() {
  return (
    <>
      <section id="about" className="relative overflow-hidden border-t border-[#253244] bg-[#0B1018] py-24">
        <div className="pointer-events-none absolute inset-0 bg-radial-crimson opacity-50" />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
            A Safer Journey Starts <span className="text-[#38BDF8]">With a Connection.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base text-[#A1AAB8] sm:text-lg">
            Explore a smarter approach to passenger safety, offline-first emergency reporting, and
            connected transit command center operations.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-[#E63946] px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-[#E63946]/25 hover:bg-[#FF4D5A] transition"
            >
              <ShieldAlert className="h-4 w-4" /> Experience BusSOS <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/control-room"
              className="inline-flex items-center gap-2 rounded-xl border border-[#253244] bg-[#111824] px-6 py-3.5 text-sm font-semibold text-[#F8FAFC] hover:border-[#38BDF8]/60 transition"
            >
              <Radio className="h-4 w-4 text-[#38BDF8]" /> Enter Demo Control Room
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#253244] bg-[#07090D] py-12 text-xs text-[#64748B]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-6 lg:px-8">
          <div className="space-y-3">
            <BusSosLogo showTagline />
            <p className="leading-relaxed text-[#A1AAB8]">
              Every Journey Deserves a Safer Way Home. Offline-first public transportation safety
              and emergency operations platform.
            </p>
          </div>

          <div>
            <p className="font-semibold uppercase tracking-wider text-[#F8FAFC]">Platform</p>
            <ul className="mt-3 space-y-2">
              <li><a href="#platform" className="hover:text-[#38BDF8]">Architecture</a></li>
              <li><a href="#features" className="hover:text-[#38BDF8]">Feature Explorer</a></li>
              <li><a href="#connectivity" className="hover:text-[#38BDF8]">Offline Engine</a></li>
              <li><Link href="/api-docs" className="hover:text-[#38BDF8]">OpenAPI Documentation</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-semibold uppercase tracking-wider text-[#F8FAFC]">Workspaces</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/passenger" className="hover:text-[#38BDF8]">Passenger SOS App</Link></li>
              <li><Link href="/driver" className="hover:text-[#38BDF8]">Driver Console</Link></li>
              <li><Link href="/control-room" className="hover:text-[#38BDF8]">Control Room EOC</Link></li>
              <li><Link href="/diagnostics" className="hover:text-[#38BDF8]">Connectivity Lab</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-semibold uppercase tracking-wider text-[#F8FAFC]">Project &amp; Legal</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/privacy" className="hover:text-[#38BDF8]">Privacy &amp; Location Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#38BDF8]">Terms &amp; Demo Disclaimer</Link></li>
              <li><span>Contact: safety-ops@bussos.demo</span></li>
              <li className="text-[#64748B]">GitHub · LinkedIn · X (Project Links)</li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-[#253244]/70 px-4 pt-6 flex flex-wrap items-center justify-between gap-2 sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} BusSOS Platform. Built for connectivity-resilient transit safety.</span>
          <span className="font-mono text-[11px]">Next.js · Prisma · PostgreSQL · PWA IndexedDB</span>
        </div>
      </footer>
    </>
  );
}

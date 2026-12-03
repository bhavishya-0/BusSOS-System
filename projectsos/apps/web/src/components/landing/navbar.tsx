"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Radio, ShieldAlert, X } from "lucide-react";
import { BusSosLogo } from "@/components/shared/bussos-logo";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { id: "home", label: "Home", href: "#home" },
  { id: "platform", label: "Platform", href: "#platform" },
  { id: "features", label: "Features", href: "#features" },
  { id: "connectivity", label: "Connectivity", href: "#connectivity" },
  { id: "control-room", label: "Control Room", href: "#control-room" },
  { id: "about", label: "About", href: "#about" },
];

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState("home");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 28);
      for (const link of [...NAV_LINKS].reverse()) {
        const el = document.getElementById(link.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160) {
            setActiveId(link.id);
            break;
          }
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b border-[#253244]/80 bg-[#07090D]/85 backdrop-blur-xl shadow-lg shadow-black/30"
          : "bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="#home" aria-label="BusSOS Home">
          <BusSosLogo />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => {
            const active = activeId === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                className={cn(
                  "relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active ? "text-[#F8FAFC]" : "text-[#A1AAB8] hover:text-[#F8FAFC]"
                )}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-[#38BDF8]" />
                )}
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <a
            href="#sos-demo"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#253244] bg-[#111824]/80 px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:border-[#38BDF8]/50 transition"
          >
            <Radio className="h-3.5 w-3.5" /> Demo
          </a>
          <Link
            href="/login"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#A1AAB8] hover:text-[#F8FAFC] transition"
          >
            Login
          </Link>
          <Link
            href="/login?tab=register"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E63946] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-[#E63946]/25 hover:bg-[#FF4D5A] transition"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Get Started
          </Link>
        </div>

        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg border border-[#253244] bg-[#111824]/80 p-2 text-[#F8FAFC] lg:hidden"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-b border-[#253244] bg-[#0B1018]/95 px-4 pb-5 pt-2 backdrop-blur-xl lg:hidden">
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#A1AAB8] hover:bg-[#111824] hover:text-[#F8FAFC]"
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-[#253244] bg-[#111824] py-2 text-center text-xs font-medium text-[#F8FAFC]"
            >
              Login
            </Link>
            <Link
              href="/login?tab=register"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg bg-[#E63946] py-2 text-center text-xs font-semibold text-white"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

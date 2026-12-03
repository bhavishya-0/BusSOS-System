"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, registerSchema, type UserRole } from "@bussos/shared";
import type { z } from "zod";
import { ArrowLeft, Bus, Lock, Radio, Settings, ShieldAlert, User } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { BusSosLogo } from "@/components/shared/bussos-logo";
import { StatusBadge } from "@/components/shared/status-badge";

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.input<typeof registerSchema>;

const ROLE_REDIRECT: Record<UserRole, string> = {
  PASSENGER: "/passenger",
  DRIVER: "/driver",
  OPERATOR: "/control-room",
  ADMIN: "/admin",
};

function LoginContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "register" ? "register" : "login";
  const [tab, setTab] = useState<"login" | "register" | "reset">(initialTab);
  const [busyRole, setBusyRole] = useState<UserRole | null>(null);
  const [resetEmail, setResetEmail] = useState("");
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const router = useRouter();
  const { refreshUser, demoLogin } = useAuth();
  const { pushToast } = useToast();

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", phone: "", role: "PASSENGER" },
  });

  const onLogin = async (values: LoginValues) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: "Sign in failed", description: data.error, tone: "error" });
      return;
    }
    await refreshUser();
    pushToast({ title: "Welcome back", description: `Signed in as ${data.user.name}`, tone: "success" });
    router.push(ROLE_REDIRECT[data.user.role as UserRole] || "/passenger");
  };

  const onRegister = async (values: RegisterValues) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: "Registration failed", description: data.error, tone: "error" });
      return;
    }
    await refreshUser();
    pushToast({ title: "Account created", description: "Welcome to BusSOS.", tone: "success" });
    router.push(ROLE_REDIRECT[data.user.role as UserRole] || "/passenger");
  };

  const handleDemo = async (role: UserRole) => {
    setBusyRole(role);
    try {
      const user = await demoLogin(role);
      pushToast({
        title: `Demo Mode: ${role}`,
        description: `Entered as ${user?.name || role} (labeled demo account).`,
        tone: "info",
      });
      router.push(ROLE_REDIRECT[role]);
    } catch (err) {
      pushToast({
        title: "Demo login unavailable",
        description: err instanceof Error ? err.message : "Failed to start demo session",
        tone: "error",
      });
    } finally {
      setBusyRole(null);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: resetEmail }),
    });
    const data = await res.json();
    setResetNotice(data.simulatedNotice || data.message || "Request processed.");
  };

  return (
    <div className="min-h-screen bg-[#07090D] text-[#F8FAFC] flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-tech-grid opacity-35" />
      <div className="relative mx-auto w-full max-w-5xl grid gap-8 lg:grid-cols-12 items-start">
        {/* Left Auth Card */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <BusSosLogo showTagline />
            <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-[#A1AAB8] hover:text-[#F8FAFC]">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
            </Link>
          </div>

          <div className="flex gap-2 rounded-xl border border-[#253244] bg-[#07090D] p-1">
            {(["login", "register", "reset"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold capitalize transition ${
                  tab === t ? "bg-[#182231] text-[#F8FAFC]" : "text-[#64748B] hover:text-[#A1AAB8]"
                }`}
              >
                {t === "reset" ? "Reset Password" : t === "register" ? "Create Account" : "Sign In"}
              </button>
            ))}
          </div>

          {tab === "login" && (
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#A1AAB8]">Email Address</label>
                <input
                  type="email"
                  {...loginForm.register("email")}
                  placeholder="commuter@example.com"
                  className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[#FF4D5A]">{loginForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1AAB8]">Password</label>
                <input
                  type="password"
                  {...loginForm.register("password")}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#FF4D5A]">{loginForm.formState.errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="w-full rounded-xl bg-[#E63946] py-3 text-sm font-semibold text-white hover:bg-[#FF4D5A] disabled:opacity-50 transition"
              >
                {loginForm.formState.isSubmitting ? "Signing In..." : "Sign In to BusSOS"}
              </button>
            </form>
          )}

          {tab === "register" && (
            <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#A1AAB8]">Full Name</label>
                  <input
                    {...registerForm.register("name")}
                    placeholder="Alex Mercer"
                    className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                  {registerForm.formState.errors.name && (
                    <p className="mt-1 text-xs text-[#FF4D5A]">{registerForm.formState.errors.name.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#A1AAB8]">Role</label>
                  <select
                    {...registerForm.register("role")}
                    className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  >
                    <option value="PASSENGER">Passenger</option>
                    <option value="DRIVER">Driver</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#A1AAB8]">Email Address</label>
                  <input
                    type="email"
                    {...registerForm.register("email")}
                    placeholder="alex@transit.org"
                    className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                  {registerForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-[#FF4D5A]">{registerForm.formState.errors.email.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#A1AAB8]">Phone (Optional)</label>
                  <input
                    {...registerForm.register("phone")}
                    placeholder="+1-415-555-0199"
                    className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1AAB8]">
                  Password (8+ chars, uppercase &amp; number)
                </label>
                <input
                  type="password"
                  {...registerForm.register("password")}
                  placeholder="SecurePass2026"
                  className="mt-1.5 w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                />
                {registerForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#FF4D5A]">{registerForm.formState.errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={registerForm.formState.isSubmitting}
                className="w-full rounded-xl bg-[#38BDF8] py-3 text-sm font-semibold text-[#07090D] hover:bg-[#7DD3FC] disabled:opacity-50 transition"
              >
                {registerForm.formState.isSubmitting ? "Creating Account..." : "Create BusSOS Account"}
              </button>
            </form>
          )}

          {tab === "reset" && (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <p className="text-xs text-[#A1AAB8]">
                Enter your account email to generate a time-limited password reset token.
              </p>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#253244] bg-[#07090D] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-xl border border-[#38BDF8]/50 bg-[#182231] py-2.5 text-xs font-semibold text-[#F8FAFC] hover:bg-[#38BDF8] hover:text-[#07090D] transition"
              >
                Request Password Reset
              </button>
              {resetNotice && (
                <div className="rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24]">
                  {resetNotice}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Right Demo Role Launcher */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between">
            <StatusBadge tone="amber" pulse>Demo Mode Showcase</StatusBadge>
            <Lock className="h-4 w-4 text-[#64748B]" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
              Instant Role-Based Demo Access
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#A1AAB8]">
              Explore every BusSOS role immediately using seeded demo accounts. Demo sessions are
              isolated and clearly labeled throughout the interface.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              {
                role: "PASSENGER" as UserRole,
                title: "Passenger — Maya Lin",
                desc: "Quick SOS, offline IndexedDB queue, emergency contacts.",
                icon: ShieldAlert,
                accent: "text-[#FF4D5A]",
              },
              {
                role: "DRIVER" as UserRole,
                title: "Driver — Marcus Vance",
                desc: "Bus status telemetry, route stops, onboard alerts.",
                icon: Bus,
                accent: "text-[#FBBF24]",
              },
              {
                role: "OPERATOR" as UserRole,
                title: "Control Room — Cmdr. Aris Thorne",
                desc: "Live map, incident triage, dispatch & escalation.",
                icon: Radio,
                accent: "text-[#38BDF8]",
              },
              {
                role: "ADMIN" as UserRole,
                title: "Admin — Sora Takahashi",
                desc: "Fleet CRUD, routes, RBAC roles, analytics & audit logs.",
                icon: Settings,
                accent: "text-[#34D399]",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.role}
                  disabled={busyRole !== null}
                  onClick={() => handleDemo(item.role)}
                  className="flex w-full items-start gap-3 rounded-2xl border border-[#253244] bg-[#07090D]/90 p-3.5 text-left hover:border-[#38BDF8]/60 hover:bg-[#182231] transition disabled:opacity-50"
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#253244] bg-[#111824]">
                    <Icon className={`h-4 w-4 ${item.accent}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#F8FAFC]">{item.title}</span>
                      <span className="font-mono text-[10px] text-[#38BDF8]">
                        {busyRole === item.role ? "Entering..." : "Enter →"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#253244] bg-[#0B1018] p-3 text-[11px] text-[#64748B] flex items-center gap-2">
            <User className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            <span>Demo data is clearly tagged and never claims real emergency dispatch.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#07090D]" />}>
      <LoginContent />
    </Suspense>
  );
}

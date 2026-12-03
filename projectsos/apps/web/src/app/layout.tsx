import type { Metadata, Viewport } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";
import { AuthProvider } from "@/components/providers/auth-provider";
import { ConnectivityProvider } from "@/components/providers/connectivity-provider";
import { ToastProvider } from "@/components/providers/toast-provider";
import { SwRegister } from "@/components/shared/sw-register";

export const metadata: Metadata = {
  title: "BusSOS — Every Journey Deserves a Safer Way Home",
  description:
    "Connectivity-resilient smart public transportation safety, offline-first SOS reporting, and emergency operations command center.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#07090D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#07090D] text-[#F8FAFC] font-sans antialiased selection:bg-[#38BDF8]/30 selection:text-[#F8FAFC]">
        <ToastProvider>
          <AuthProvider>
            <ConnectivityProvider>
              <SwRegister />
              {children}
            </ConnectivityProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

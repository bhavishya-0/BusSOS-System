import React from "react";
import { LandingNavbar } from "@/components/landing/navbar";
import { HeroSection } from "@/components/landing/hero-section";
import { ProblemSection } from "@/components/landing/problem-section";
import { SolutionWorkflowSection } from "@/components/landing/solution-workflow-section";
import { QuickSosDemoSection } from "@/components/landing/quick-sos-demo-section";
import { OfflineExperienceSection } from "@/components/landing/offline-experience-section";
import { ControlRoomPreviewSection } from "@/components/landing/control-room-preview-section";
import { EcosystemNetworkSection } from "@/components/landing/ecosystem-network-section";
import { AnalyticsPreviewSection } from "@/components/landing/analytics-preview-section";
import { FeatureExplorerSection } from "@/components/landing/feature-explorer-section";
import { FinalCtaFooter } from "@/components/landing/final-cta-footer";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#07090D] text-[#F8FAFC]">
      <LandingNavbar />
      <main>
        <HeroSection />
        <ProblemSection />
        <SolutionWorkflowSection />
        <QuickSosDemoSection />
        <OfflineExperienceSection />
        <ControlRoomPreviewSection />
        <EcosystemNetworkSection />
        <AnalyticsPreviewSection />
        <FeatureExplorerSection />
      </main>
      <FinalCtaFooter />
    </div>
  );
}

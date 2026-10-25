import React from "react";
import { PatientWorkspaceProvider } from "@/components/clinical/PatientWorkspaceContext";
import ClinicalAppShell from "@/components/clinical/ClinicalAppShell";
import InactivityLogout from "@/components/clinical/InactivityLogout";
import PatientWorkspaceTabBar from "@/components/clinical/PatientWorkspaceTabBar";
import PatientBannerStrip from "@/components/clinical/PatientBannerStrip";

interface PatientWorkspaceLayoutProps {
  children: React.ReactNode;
  params: Promise<{ patientId: string }>;
}

export default async function PatientWorkspaceLayout({
  children,
  params,
}: PatientWorkspaceLayoutProps) {
  const resolvedParams = await params;
  const patientId = resolvedParams.patientId;

  return (
    <PatientWorkspaceProvider patientId={patientId}>
      <ClinicalAppShell activeNav="directory" title="Bedside Care Workspace">
        <div className="max-w-[1800px] mx-auto p-4 space-y-3 font-sans text-[13px] text-[#111827]">
          <InactivityLogout />
          <PatientWorkspaceTabBar patientId={patientId} />
          <PatientBannerStrip />
          <main id="patient-workspace-tab-content" className="w-full">
            {children}
          </main>
        </div>
      </ClinicalAppShell>
    </PatientWorkspaceProvider>
  );
}

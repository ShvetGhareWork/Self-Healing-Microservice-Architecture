"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePatientWorkspace } from "./PatientWorkspaceContext";

export type WorkspaceTabId =
  | "overview"
  | "assessment"
  | "vitals"
  | "orders"
  | "notes"
  | "discharge";

interface PatientWorkspaceTabBarProps {
  patientId: string | number;
  activeTab?: WorkspaceTabId;
  patientName?: string;
  mrn?: string;
}

export default function PatientWorkspaceTabBar({
  patientId,
  activeTab: explicitActiveTab,
  patientName: explicitPatientName,
  mrn: explicitMrn,
}: PatientWorkspaceTabBarProps) {
  const pathname = usePathname();
  const workspace = usePatientWorkspace();

  const activeTab: WorkspaceTabId = useMemo(() => {
    if (explicitActiveTab) return explicitActiveTab;
    if (!pathname) return "overview";
    if (pathname.includes("/assessment")) return "assessment";
    if (pathname.includes("/vitals")) return "vitals";
    if (pathname.includes("/orders")) return "orders";
    if (pathname.includes("/notes")) return "notes";
    if (pathname.includes("/discharge")) return "discharge";
    return "overview";
  }, [explicitActiveTab, pathname]);

  const tabs: { id: WorkspaceTabId; label: string; path: string }[] = [
    {
      id: "overview",
      label: "Overview",
      path: `/terminal/workspace/${patientId}`,
    },
    {
      id: "assessment",
      label: "Initial Assessment",
      path: `/terminal/workspace/${patientId}/assessment`,
    },
    {
      id: "vitals",
      label: "Vitals & Monitoring",
      path: `/terminal/workspace/${patientId}/vitals`,
    },
    {
      id: "orders",
      label: "Orders & Prescriptions",
      path: `/terminal/workspace/${patientId}/orders`,
    },
    {
      id: "notes",
      label: "Progress Notes",
      path: `/terminal/workspace/${patientId}/notes`,
    },
    {
      id: "discharge",
      label: "Discharge Summary",
      path: `/terminal/workspace/${patientId}/discharge`,
    },
  ];

  const currentTabLabel = tabs.find((t) => t.id === activeTab)?.label || "Overview";
  const patientDisplayName =
    explicitPatientName ||
    workspace?.patientDisplayName ||
    `Patient #${patientId}`;
  const displayMrn =
    explicitMrn ||
    workspace?.displayMrn ||
    (String(patientId).startsWith("PT-") ? patientId : `PT-2026-${patientId}`);

  return (
    <div className="space-y-1.5 select-none">
      {/* Breadcrumb Row with Single Patient Roster Link */}
      <div className="flex items-center gap-1.5 text-[12px] text-[#4B5563] px-1">
        <Link
          href="/clinical/dashboard"
          className="text-[#2563EB] hover:underline"
        >
          Patient Roster
        </Link>
        <span className="text-[#9CA3AF]">/</span>
        <span className="font-semibold text-[#111827]">
          {patientDisplayName}
        </span>
        <span className="text-[#9CA3AF]">/</span>
        <span className="font-mono text-[#374151]">
          {displayMrn}
        </span>
        <span className="text-[#9CA3AF]">/</span>
        <span className="text-[#111827]">
          {currentTabLabel}
        </span>
      </div>

      {/* Flat Text Tabs with 2px Underline on Active Tab */}
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] px-3">
        <nav className="flex items-center gap-6 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;

            return (
              <Link
                key={tab.id}
                href={tab.path}
                prefetch={true}
                className={`py-2 text-[13px] border-b-2 transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "border-[#2563EB] text-[#2563EB] font-semibold"
                    : "border-transparent text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

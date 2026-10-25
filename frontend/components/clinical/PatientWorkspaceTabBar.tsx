"use client";

import React from "react";
import Link from "next/link";
import { ehrTokens } from "@/lib/ehrTokens";

interface PatientWorkspaceTabBarProps {
  patientId: string | number;
  activeTab: "overview" | "assessment" | "vitals" | "orders" | "notes" | "discharge";
  patientName?: string;
  mrn?: string;
}

export default function PatientWorkspaceTabBar({
  patientId,
  activeTab,
  patientName,
  mrn,
}: PatientWorkspaceTabBarProps) {
  const tabs = [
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
      label: "Orders & Rx",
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

  return (
    <div className="space-y-2 mb-3">
      {/* Breadcrumb Navigation Row: Single Patient Roster plain text link */}
      <div className="flex items-center justify-between text-xs text-slate-500 py-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link
            href="/terminal/workspace/patients"
            prefetch={true}
            className="text-[#1D4ED8] hover:underline"
          >
            ← Patient Roster
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-800 font-medium">
            {patientName || `Patient #${patientId}`}
          </span>
          <span className="font-mono text-slate-500 text-[11px]">
            ({mrn || (String(patientId).startsWith("PT-") ? patientId : `#${patientId}`)})
          </span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-700 capitalize font-medium">
            {activeTab === "overview"
              ? "Bedside Chart"
              : activeTab === "assessment"
              ? "Clinical Assessment"
              : activeTab === "vitals"
              ? "Bedside Vitals"
              : activeTab === "orders"
              ? "Orders & Prescriptions"
              : activeTab === "notes"
              ? "Progress Notes (SOAP)"
              : "Discharge Documentation"}
          </span>
        </div>
      </div>

      {/* Flat Text Tab Row: 2px underline on active, no icons, no badges */}
      <div className="bg-white border-b border-[#D1D5DB] -mx-4 px-4">
        <div className="flex items-center gap-6 overflow-x-auto scrollbar-none">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;

            return (
              <Link
                key={tab.id}
                href={tab.path}
                prefetch={true}
                className={`py-2 text-[13px] whitespace-nowrap transition-colors relative block cursor-pointer ${
                  isActive
                    ? "text-[#1D4ED8] font-semibold border-b-2 border-[#1D4ED8] -mb-[1px]"
                    : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

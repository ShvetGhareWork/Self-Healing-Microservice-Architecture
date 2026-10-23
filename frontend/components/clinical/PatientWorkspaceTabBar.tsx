"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardCheck,
  HeartPulse,
  Pill,
  FileText,
  FileCheck2,
  ChevronRight,
  ArrowLeft
} from "lucide-react";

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
  const router = useRouter();

  const tabs = [
    {
      id: "overview",
      label: "Overview",
      path: `/terminal/workspace/${patientId}`,
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: "assessment",
      label: "Initial Assessment",
      path: `/terminal/workspace/${patientId}/assessment`,
      icon: ClipboardCheck,
      badge: "Doctor",
    },
    {
      id: "vitals",
      label: "Vitals & Monitoring",
      path: `/terminal/workspace/${patientId}/vitals`,
      icon: HeartPulse,
      badge: "Nurse",
    },
    {
      id: "orders",
      label: "Orders & Rx",
      path: `/terminal/workspace/${patientId}/orders`,
      icon: Pill,
      badge: "Doctor",
    },
    {
      id: "notes",
      label: "Progress Notes",
      path: `/terminal/workspace/${patientId}/notes`,
      icon: FileText,
      badge: "SOAP",
    },
    {
      id: "discharge",
      label: "Discharge Summary",
      path: `/terminal/workspace/${patientId}/discharge`,
      icon: FileCheck2,
      badge: "Doctor",
    },
  ];

  return (
    <div className="space-y-4 mb-6">
      {/* Breadcrumb Navigation & Top Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <nav className="flex items-center gap-1.5 sm:gap-2 text-xs font-semibold text-slate-500 flex-wrap select-none">
          <button
            onClick={() => router.push("/terminal/workspace/patients")}
            className="hover:text-teal-700 flex items-center gap-1 transition-colors"
          >
            <span>Patient Search</span>
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-bold text-slate-900 truncate max-w-[180px] sm:max-w-none">
            {patientName || `Patient #${patientId}`}
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-teal-50 border border-teal-200/60 text-teal-700 font-bold shrink-0">
            {mrn || (String(patientId).startsWith("PT-") ? patientId : `#${patientId}`)}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-teal-700 font-bold capitalize truncate">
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
        </nav>

        <button
          onClick={() => router.push("/terminal/workspace/patients")}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 border border-slate-200 shadow-2xs transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-teal-600" />
          <span>Patient Roster</span>
        </button>
      </div>

      {/* Patient Navigation Tab Bar (Reference 4) */}
      <div className="bg-white rounded-xl shadow-2xs px-4 pt-1 border border-slate-200/90">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => router.push(tab.path)}
                className={`min-h-11 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all flex items-center gap-2 relative shrink-0 ${
                  isActive
                    ? "text-teal-800 bg-teal-50/50 font-bold before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:h-0.5 before:bg-teal-600"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-teal-600" : "text-slate-400"}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-bold ${
                      isActive
                        ? "bg-teal-100 text-teal-800 border border-teal-200/60"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

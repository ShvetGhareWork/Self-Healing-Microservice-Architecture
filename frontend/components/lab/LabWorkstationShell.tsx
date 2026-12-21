"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import InactivityLogout from "../clinical/InactivityLogout";
import ClinicalAlertBell from "../clinical/ClinicalAlertBell";
import { ehrTokens } from "@/lib/ehrTokens";

export type LabTabId = "queue" | "bench" | "verify" | "archive";

interface LabWorkstationShellProps {
  children: React.ReactNode;
  activeTab: LabTabId;
  onTabChange: (tab: LabTabId) => void;
  counts?: {
    queue: number;
    bench: number;
    verify: number;
    archive: number;
  };
}

export default function LabWorkstationShell({
  children,
  activeTab,
  onTabChange,
  counts,
}: LabWorkstationShellProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/clinical/login");
  };

  const displayName = profile?.fullName || profile?.username || "Lab Staff";
  const staffId = profile?.staffId || "LTC-2026";
  const primaryRole = profile?.roles?.[0] || "LAB_TECHNICIAN";

  const tabs: Array<{ id: LabTabId; label: string; count?: number }> = [
    { id: "queue", label: "Order & Specimen Queue", count: counts?.queue },
    { id: "bench", label: "Bench & Analyzer Entry", count: counts?.bench },
    { id: "verify", label: "Pathologist Verification", count: counts?.verify },
    { id: "archive", label: "Completed Reports Archive", count: counts?.archive },
  ];

  return (
    <div
      className="min-h-screen text-slate-900 font-sans antialiased selection:bg-blue-100 selection:text-blue-900"
      style={{
        backgroundColor: ehrTokens.colors.pageBg,
        fontFamily: ehrTokens.typography.fontSans,
        fontSize: ehrTokens.typography.fontSizeBody,
      }}
    >
      <InactivityLogout />

      {/* Row 1: Slim Workstation Top Bar */}
      <header className="bg-white border-b border-[#D1D5DB] px-4 py-2 flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <Link
            href="/lab"
            className="font-bold text-slate-900 hover:text-[#1D4ED8] tracking-tight"
          >
            MEDICORE EHR
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-normal">
            Laboratory &amp; Diagnostics Workstation
          </span>
          <span className="hidden sm:inline-block font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] border border-[#D1D5DB] text-slate-700">
            {primaryRole.replace("_", " ")}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ClinicalAlertBell />
          <span className="text-slate-300">|</span>
          <span className="text-slate-800 font-medium">
            {displayName}{" "}
            <span className="font-mono text-slate-500 text-[11px]">[{staffId}]</span>
          </span>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={handleLogout}
            className="text-[#1D4ED8] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium"
          >
            Log out
          </button>
        </div>
      </header>

      {/* Row 2: Flat Tabs with 2px Blue Underline */}
      <div className="bg-white border-b border-[#D1D5DB] px-4 select-none">
        <div className="flex items-center gap-6 overflow-x-auto scrollbar-none max-w-[1700px] mx-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`py-2 text-[13px] whitespace-nowrap transition-colors relative flex items-center gap-1.5 cursor-pointer bg-transparent border-x-0 border-t-0 ${
                  isActive
                    ? "text-[#1D4ED8] font-semibold border-b-2 border-[#1D4ED8] -mb-[1px]"
                    : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.2 rounded-[2px] border ${
                      isActive
                        ? "bg-blue-50 text-[#1D4ED8] border-blue-200"
                        : "bg-[#F9FAFB] text-slate-500 border-[#E5E7EB]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workstation Body */}
      <main className="w-full px-4 py-3 max-w-[1700px] mx-auto space-y-3">
        {children}
      </main>
    </div>
  );
}

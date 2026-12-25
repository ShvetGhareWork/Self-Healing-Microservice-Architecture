"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import InactivityLogout from "../clinical/InactivityLogout";
import { ehrTokens } from "@/lib/ehrTokens";

import MfaSetupModal from "./MfaSetupModal";

interface AdminWorkstationShellProps {
  children: React.ReactNode;
  activeTab?: "staff" | "admissions" | "activity";
}

export default function AdminWorkstationShell({
  children,
  activeTab,
}: AdminWorkstationShellProps) {
  const router = useRouter();
  const rawPathname = usePathname();
  const pathname = rawPathname || "";
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isMfaModalOpen, setIsMfaModalOpen] = useState(false);

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/admin/login");
  };

  const currentTab =
    activeTab ||
    (pathname.includes("/admissions")
      ? "admissions"
      : pathname.includes("/activity")
      ? "activity"
      : "staff");

  const displayName = profile?.fullName || profile?.username || "Administrator";
  const staffId = profile?.staffId || "ADM-2026-0272";

  const tabs = [
    {
      id: "staff",
      label: "Staff Directory & Personnel",
      href: "/dashboard",
    },
    {
      id: "admissions",
      label: "Patient Admissions & Bed Roster",
      href: "/admissions",
    },
    {
      id: "activity",
      label: "Audit Logs & System Activity",
      href: "/activity",
    },
    {
      id: "remediation",
      label: "AI Self-Healing & Remediation",
      href: "/remediation",
    },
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
      <MfaSetupModal isOpen={isMfaModalOpen} onClose={() => setIsMfaModalOpen(false)} />

      {/* Row 1: Slim Admin Top Bar (Exact Reference Match) */}
      <header className="bg-white border-b border-[#D1D5DB] px-4 py-2 flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="font-bold text-slate-900 hover:text-blue-700 tracking-tight"
          >
            MEDICORE HOSPITAL INFORMATION SYSTEM
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-normal">ADMINISTRATIVE OPERATIONS CONSOLE</span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-800 font-medium">
            {displayName} <span className="font-mono text-slate-500 text-[11px]">[{staffId}]</span>
          </span>
          <span className="text-slate-300">|</span>
          <button
            onClick={() => setIsMfaModalOpen(true)}
            className="text-[#1D4ED8] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium"
          >
            2FA Security
          </button>
          <span className="text-slate-300">|</span>
          <Link
            href="/terminal/workspace/patients"
            className="text-[#1D4ED8] hover:underline"
          >
            Clinical Workspace
          </Link>
          <span className="text-slate-300">|</span>
          <button
            onClick={handleLogout}
            className="text-[#1D4ED8] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Row 2: Flat Tabs with 2px underline (Exact Reference Match) */}
      <div className="bg-white border-b border-[#D1D5DB] px-4 select-none">
        <div className="flex items-center gap-6 overflow-x-auto scrollbar-none max-w-[1700px] mx-auto">
          {tabs.map((tab) => {
            const isActive = currentTab === tab.id;
            return (
              <Link
                key={tab.id}
                href={tab.href}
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

      {/* Main Admin Workstation Content */}
      <main className="w-full px-4 py-3 max-w-[1700px] mx-auto space-y-3">
        {children}
      </main>
    </div>
  );
}

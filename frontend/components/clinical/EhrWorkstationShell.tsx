"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import InactivityLogout from "./InactivityLogout";
import ClinicalAlertBell from "./ClinicalAlertBell";
import { ehrTokens } from "@/lib/ehrTokens";

interface EhrWorkstationShellProps {
  children: React.ReactNode;
}

export default function EhrWorkstationShell({ children }: EhrWorkstationShellProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/clinical/login");
  };

  const displayName = profile?.fullName || profile?.username || "Clinician";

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

      {/* Slim Top Bar: Exactly matching reference EHR workstation */}
      <header className="bg-white border-b border-[#D1D5DB] px-4 py-2 flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <Link
            href="/terminal/workspace/patients"
            className="font-bold text-slate-900 hover:text-blue-700 tracking-tight"
          >
            MediCore EHR
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-normal">Clinical Workstation</span>
        </div>

        <div className="flex items-center gap-3">
          <ClinicalAlertBell />
          <span className="text-slate-300">|</span>
          <span className="text-slate-800 font-medium">
            {displayName}
          </span>
          <span className="text-slate-300">|</span>
          <button
            onClick={handleLogout}
            className="text-[#1D4ED8] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium"
          >
            Log out
          </button>
        </div>
      </header>

      {/* Main Workstation Body */}
      <main className="w-full px-4 py-3 max-w-[1700px] mx-auto space-y-3">
        {children}
      </main>
    </div>
  );
}

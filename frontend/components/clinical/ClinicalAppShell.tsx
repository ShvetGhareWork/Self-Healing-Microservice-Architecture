"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import InactivityLogout from "./InactivityLogout";

interface ClinicalAppShellProps {
  children: React.ReactNode;
  activeNav?: string;
  facilityName?: string;
  title?: string;
  patientContext?: {
    patientId: string | number;
    patientName?: string;
    mrn?: string;
  };
}

export default function ClinicalAppShell({ children }: ClinicalAppShellProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/clinical/login");
  };

  const isDoctor = profile?.roles?.includes("DOCTOR") || false;
  const clinicianTitle = profile?.fullName
    ? (profile.fullName.startsWith("Dr.") ? profile.fullName : `Dr. ${profile.fullName}`)
    : (isDoctor ? "Dr. Edgar Reige" : "Clinician");

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#111827] flex flex-col font-sans antialiased text-[13px]">
      <InactivityLogout />

      {/* Slim Top Bar Only (Hospital EHR Workstation) */}
      <header className="sticky top-0 z-30 flex h-9 items-center justify-between border-b border-[#D1D5DB] bg-white px-4 shrink-0 select-none">
        {/* App Name in Plain Text */}
        <div className="flex items-center gap-3">
          <Link
            href="/clinical/dashboard"
            className="text-[14px] font-semibold tracking-tight text-[#111827] hover:text-[#2563EB] transition-colors"
          >
            MediCore EHR
          </Link>
          <span className="text-[#9CA3AF]">|</span>
          <span className="text-[12px] text-[#6B7280]">Clinical Workstation</span>
        </div>

        {/* User Info & Plain Logout Link */}
        <div className="flex items-center gap-3 text-[13px]">
          <span className="text-[#374151] font-medium">{clinicianTitle}</span>
          <span className="text-[#9CA3AF]">|</span>
          <button
            onClick={handleLogout}
            className="text-[#2563EB] hover:underline cursor-pointer font-medium p-0 bg-transparent border-0"
          >
            Log out
          </button>
        </div>
      </header>

      {/* Main Full-Width Body */}
      <main className="w-full flex-1 bg-[#F3F4F6] p-3">
        {children}
      </main>

      {/* Minimal Footer */}
      <footer className="w-full border-t border-[#D1D5DB] bg-white py-1 px-4 text-[11px] text-[#6B7280] flex justify-between select-none shrink-0">
        <span>Point-of-Care EHR · v4.2.1</span>
        <span>Secure Session</span>
      </footer>
    </div>
  );
}

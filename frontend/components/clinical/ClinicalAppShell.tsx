"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import InactivityLogout from "./InactivityLogout";
import {
  Stethoscope,
  LogOut,
  Building2,
  Bell,
  Clock,
  Activity,
  Users,
  HeartPulse,
  FolderOpen,
  Settings,
  Pill,
  Lock,
  ChevronRight
} from "lucide-react";

interface ClinicalAppShellProps {
  children: React.ReactNode;
  activeNav?: "dashboard" | "patients" | "directory" | "admissions" | "beds" | "records" | "orders" | "settings";
  facilityName?: string;
  title?: string;
  patientContext?: {
    patientId: string | number;
    patientName?: string;
    mrn?: string;
  };
}

export default function ClinicalAppShell({
  children,
  activeNav = "dashboard",
  facilityName = "City Central Hospital · Acute Inpatient Wards",
  title,
  patientContext,
}: ClinicalAppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [currentTime, setCurrentTime] = useState<string>("");

  useEffect(() => {
    setProfile(getUserProfile());

    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    };

    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/clinical/login");
  };

  const isDoctor = profile?.roles?.includes("DOCTOR") || false;
  const isNurse = profile?.roles?.includes("NURSE") || false;

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] flex font-sans selection:bg-[#86f2e4] selection:text-[#00201d]">
      <InactivityLogout />

      {/* 1. Left Sidebar Navigation (#0B3B3C deep navy-teal from Reference 3 & 4) */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-[#0B3B3C] text-slate-200 z-50 flex flex-col justify-between select-none shadow-[0_1px_8px_rgba(0,0,0,0.08)]">
        <div className="flex flex-col">
          {/* Logo Header */}
          <div
            onClick={() => router.push("/clinical/dashboard")}
            className="h-16 px-6 flex items-center gap-3 bg-[#082e2f] border-b border-[#004f47] cursor-pointer hover:bg-[#062627] transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-[#86f2e4] text-[#006a61] flex items-center justify-center shadow-sm">
              <Stethoscope className="w-5 h-5 text-[#006a61]" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold text-white tracking-tight leading-tight">
                MediCore HMS
              </span>
              <span className="text-[10px] font-semibold tracking-wider text-[#89f5e7] uppercase leading-tight">
                CLINICAL TERMINAL
              </span>
            </div>
          </div>

          {/* Clinical Operations Navigation */}
          <div className="px-3 py-6">
            <div className="px-3 mb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Clinical Operations
            </div>
            <nav className="space-y-1">
              <button
                type="button"
                onClick={() => router.push("/clinical/dashboard")}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-r-lg text-sm font-semibold transition-colors text-left ${
                  activeNav === "dashboard" || pathname === "/clinical/dashboard"
                    ? "border-l-4 border-[#06B6D4] bg-[#004f47] text-white"
                    : "text-slate-300 hover:bg-[#082e2f] hover:text-white"
                }`}
              >
                <Activity className="w-4 h-4 text-cyan-300" />
                <span>Patient Search</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/terminal/workspace/patients")}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-r-lg text-sm font-semibold transition-colors text-left ${
                  activeNav === "patients" || pathname === "/terminal/workspace/patients"
                    ? "border-l-4 border-[#06B6D4] bg-[#004f47] text-white"
                    : "text-slate-300 hover:bg-[#082e2f] hover:text-white"
                }`}
              >
                <Users className="w-4 h-4 text-slate-400" />
                <span>Active Patients</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/admissions")}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-r-lg text-sm font-semibold transition-colors text-left ${
                  activeNav === "admissions"
                    ? "border-l-4 border-[#06B6D4] bg-[#004f47] text-white"
                    : "text-slate-300 hover:bg-[#082e2f] hover:text-white"
                }`}
              >
                <Building2 className="w-4 h-4 text-slate-400" />
                <span>Admissions</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/terminal/workspace/patients")}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-r-lg text-slate-300 hover:bg-[#082e2f] hover:text-white transition-colors text-sm font-medium text-left"
              >
                <HeartPulse className="w-4 h-4 text-slate-400" />
                <span>Bed Management</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/terminal/workspace/patients")}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-r-lg text-slate-300 hover:bg-[#082e2f] hover:text-white transition-colors text-sm font-medium text-left"
              >
                <FolderOpen className="w-4 h-4 text-slate-400" />
                <span>Clinical Records</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/terminal/workspace/patients")}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-r-lg text-slate-300 hover:bg-[#082e2f] hover:text-white transition-colors text-sm font-medium text-left"
              >
                <Pill className="w-4 h-4 text-slate-400" />
                <span>Pharmacy Orders</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/clinical/dashboard")}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-r-lg text-slate-300 hover:bg-[#082e2f] hover:text-white transition-colors text-sm font-medium text-left"
              >
                <Settings className="w-4 h-4 text-slate-400" />
                <span>Settings</span>
              </button>
            </nav>
          </div>
        </div>

        {/* Workstation & Active Clinician Session Card (Bottom Sidebar) */}
        <div className="p-4 mx-3 mb-4 rounded-xl bg-[#082e2f] text-slate-300 border border-[#005049]">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-[#86f2e4] animate-pulse" />
            <span className="text-[11px] font-bold text-[#89f5e7] uppercase tracking-wider">
              Online Workstation
            </span>
          </div>
          <div className="text-xs font-bold text-white tracking-wide truncate">
            {profile?.fullName || "Dr. Attending Clinician"}
          </div>
          <div className="text-[11px] font-mono text-[#86f2e4] mt-0.5">
            ID #{profile?.staffId || "DOC-XXXX"}
          </div>
          <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
            <span>Cardiology Ward 3</span>
            <span className="bg-[#006a61] text-[#86f2e4] px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase">
              {isDoctor ? "Doctor" : isNurse ? "Nurse" : "Clinician"}
            </span>
          </div>
        </div>
      </aside>

      {/* 2. Main Area with Left Offset */}
      <div className="pl-64 flex-1 flex flex-col min-w-0">
        
        {/* Top Header Bar */}
        <header className="fixed top-0 left-64 right-0 h-16 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center justify-between px-8">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#eff4ff] text-[#0b1c30]">
              <Building2 className="w-4 h-4 text-[#006a61]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Facility:
              </span>
              <span className="text-sm font-bold text-[#0b1c30]">
                {facilityName}
              </span>
            </div>

            {patientContext && (
              <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-slate-500 bg-slate-50 border border-slate-200 px-3 py-1 rounded-lg">
                <span className="text-slate-400">Patient:</span>
                <span className="font-bold text-[#0b1c30]">{patientContext.patientName || `Patient #${patientContext.patientId}`}</span>
                {patientContext.mrn && (
                  <span className="font-mono text-[11px] text-[#006a61] bg-[#e5eeff] px-1.5 py-0.2 rounded font-bold">
                    {patientContext.mrn}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-5">
            {/* Live Clock */}
            <div className="hidden md:flex items-center gap-1.5 text-xs font-mono font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
              <Clock className="w-3.5 h-3.5 text-[#006a61]" />
              <span>{currentTime || "00:00:00"}</span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              className="relative w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-600 ring-2 ring-white" />
            </button>

            <div className="h-6 w-px bg-slate-200" />

            {/* Clinician Profile */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-xs font-bold text-[#0b1c30] leading-tight">
                  {profile?.fullName || "Clinician"}
                </span>
                <span className="text-[11px] text-[#006a61] font-semibold leading-tight capitalize">
                  {isDoctor ? "Attending Physician" : isNurse ? "Staff Nurse" : "Clinical Officer"}
                </span>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#131b2e] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                {profile?.initials || (isDoctor ? "DR" : isNurse ? "RN" : "CL")}
              </div>
            </div>

            {/* Logout / End Session */}
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-all cursor-pointer"
              title="End Bedside Session / Log out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 3. Main Body */}
        <main className="w-full pt-16 bg-[#f8f9ff] min-h-screen">
          {children}
        </main>

        {/* 4. Footer */}
        <footer className="w-full bg-white border-t border-slate-200 py-3.5 px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-400 text-xs font-medium">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#006a61]" />
            <span>Point-of-Care EHR Sync Active · MediCore Care v4.2.1</span>
          </div>
          <div>Secure Encrypted Session · Acute Care Operations</div>
        </footer>

      </div>
    </div>
  );
}

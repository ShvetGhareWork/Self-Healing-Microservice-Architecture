"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import InactivityLogout from "./InactivityLogout";
import {
  Stethoscope,
  LogOut,
  Building2,
  Clock,
  Activity,
  Users,
  HeartPulse,
  FolderOpen,
  Settings,
  Pill,
  Menu,
  X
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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

  const navigateTo = (path: string) => {
    setIsMobileMenuOpen(false);
    router.push(path);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full justify-between select-none">
      <div className="flex flex-col">
        {/* Logo Header */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity"
            aria-label="Return to Homepage"
          >
            <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center font-bold text-white shadow-sm shrink-0">
              M
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-wide text-white leading-tight">
                MediCore
              </span>
              <span className="text-[10px] font-semibold tracking-wider text-teal-400 uppercase leading-tight">
                CLINICAL TERMINAL
              </span>
            </div>
          </Link>
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="text-slate-400 hover:text-white p-1 lg:hidden cursor-pointer rounded-lg hover:bg-slate-800/60 transition-colors"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Clinical Operations Navigation */}
        <div className="px-3 pt-5 pb-2 text-[10px] font-bold text-slate-500 tracking-wider uppercase">
          WORKSPACE
        </div>
        <nav className="px-3 space-y-1">
          <button
            type="button"
            onClick={() => navigateTo("/clinical/dashboard")}
            className={`w-full group relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-xl transition-all cursor-pointer text-left ${
              activeNav === "dashboard"
                ? "bg-slate-800/90 text-white font-medium shadow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50"
            }`}
          >
            {activeNav === "dashboard" && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-teal-400" />
            )}
            <span
              className={`flex items-center justify-center w-7 h-7 rounded-md shrink-0 transition-colors ${
                activeNav === "dashboard" ? "bg-teal-500/15 text-teal-400" : "text-slate-400 group-hover:text-white"
              }`}
            >
              <Activity size={16} />
            </span>
            <span className="text-sm truncate">Patient Search</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo("/terminal/workspace/patients")}
            className={`w-full group relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-xl transition-all cursor-pointer text-left ${
              activeNav === "patients"
                ? "bg-slate-800/90 text-white font-medium shadow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50"
            }`}
          >
            {activeNav === "patients" && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-teal-400" />
            )}
            <span
              className={`flex items-center justify-center w-7 h-7 rounded-md shrink-0 transition-colors ${
                activeNav === "patients" ? "bg-teal-500/15 text-teal-400" : "text-slate-400 group-hover:text-white"
              }`}
            >
              <Users size={16} />
            </span>
            <span className="text-sm truncate">Active Patients</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo("/admissions")}
            className={`w-full group relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-xl transition-all cursor-pointer text-left ${
              activeNav === "admissions"
                ? "bg-slate-800/90 text-white font-medium shadow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50"
            }`}
          >
            {activeNav === "admissions" && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-teal-400" />
            )}
            <span
              className={`flex items-center justify-center w-7 h-7 rounded-md shrink-0 transition-colors ${
                activeNav === "admissions" ? "bg-teal-500/15 text-teal-400" : "text-slate-400 group-hover:text-white"
              }`}
            >
              <Building2 size={16} />
            </span>
            <span className="text-sm truncate">Admissions</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo("/terminal/workspace/patients")}
            className="w-full group relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/50 transition-colors text-left cursor-pointer"
          >
            <span className="flex items-center justify-center w-7 h-7 rounded-md shrink-0 text-slate-400 group-hover:text-white">
              <HeartPulse size={16} />
            </span>
            <span className="text-sm truncate">Bed Management</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo("/terminal/workspace/patients")}
            className="w-full group relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/50 transition-colors text-left cursor-pointer"
          >
            <span className="flex items-center justify-center w-7 h-7 rounded-md shrink-0 text-slate-400 group-hover:text-white">
              <FolderOpen size={16} />
            </span>
            <span className="text-sm truncate">Clinical Records</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo("/terminal/workspace/patients")}
            className="w-full group relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/50 transition-colors text-left cursor-pointer"
          >
            <span className="flex items-center justify-center w-7 h-7 rounded-md shrink-0 text-slate-400 group-hover:text-white">
              <Pill size={16} />
            </span>
            <span className="text-sm truncate">Pharmacy Orders</span>
          </button>
        </nav>

        <div className="px-3 pt-6 pb-2 text-[10px] font-bold text-slate-500 tracking-wider uppercase">
          SUPPORT
        </div>
        <nav className="px-3 space-y-1">
          <button
            type="button"
            onClick={() => navigateTo("/clinical/dashboard")}
            className="w-full group relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/50 transition-colors text-left cursor-pointer"
          >
            <span className="flex items-center justify-center w-7 h-7 rounded-md shrink-0 text-slate-400 group-hover:text-white">
              <Settings size={16} />
            </span>
            <span className="text-sm truncate">Settings</span>
          </button>
        </nav>
      </div>

      {/* User Profile Card & Sign Out */}
      <div className="p-3 border-t border-slate-800/80">
        <div className="w-full flex items-center gap-3 px-3 py-2.5 bg-slate-800/50 rounded-xl text-white border border-slate-700/50 hover:bg-slate-800 transition-colors">
          <div className="w-8 h-8 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-xs font-semibold shrink-0 text-slate-200">
            {profile?.initials || (isDoctor ? "DR" : isNurse ? "RN" : "CL")}
          </div>
          <div className="text-xs min-w-0 flex-1 text-left">
            <p className="font-semibold truncate text-white">{profile?.fullName || "Attending Clinician"}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {profile?.staffId ? `${profile.staffId} • ${isDoctor ? "Doctor" : isNurse ? "Nurse" : "Clinician"}` : (isDoctor ? "Doctor" : "Clinician")}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-1 text-slate-500 hover:text-rose-400 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex font-sans selection:bg-teal-100 selection:text-teal-900">
      <InactivityLogout />

      {/* 1. Desktop Left Sidebar Navigation */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-800/80 bg-[#0a0f1c] text-slate-300 z-50 shadow-xl">
        <SidebarContent />
      </aside>

      {/* 2. Mobile Drawer Navigation Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0a0f1c] text-slate-300 lg:hidden shadow-2xl transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent />
      </aside>

      {/* 3. Main Area with Left Offset on Desktop Only */}
      <div className="lg:pl-64 flex-1 flex flex-col min-w-0">
        
        {/* Top Header Bar */}
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 lg:px-8 backdrop-blur shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-slate-400 truncate">
                Hospital operations
              </p>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                Good morning, {profile?.fullName || "Doctor"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Live Clock */}
            <div className="hidden md:flex items-center gap-1.5 text-xs font-mono font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200/60">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              <span>{currentTime || "00:00:00"}</span>
            </div>

            <span className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:inline border border-emerald-200/50">
              All systems operational
            </span>

            <span className="grid size-8 sm:size-9 place-items-center rounded-full bg-teal-100 text-xs sm:text-sm font-bold text-teal-800">
              {profile?.initials || (isDoctor ? "DR" : isNurse ? "RN" : "CL")}
            </span>

            {/* Logout / End Session */}
            <button
              onClick={handleLogout}
              className="p-1.5 sm:p-2 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 4. Main Body */}
        <main className="w-full bg-slate-50 min-h-screen">
          {children}
        </main>

        {/* 5. Footer */}
        <footer className="w-full bg-white border-t border-slate-200 py-3.5 px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-500 text-xs font-medium text-center sm:text-left">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span>Point-of-Care EHR Sync Active · MediCore Care v4.2.1</span>
          </div>
          <div>Secure Encrypted Session · Acute Care Operations</div>
        </footer>

      </div>
    </div>
  );
}

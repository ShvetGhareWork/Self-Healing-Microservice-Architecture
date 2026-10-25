"use client";

import Link from "next/link";
<<<<<<< Updated upstream
import { usePathname } from "next/navigation";
import { Activity, CalendarDays, LogOut, Settings, Users } from "lucide-react";
import { useEffect, useState } from "react";

const links = [
  { href: "/dashboard", label: "Staff directory", icon: Users },
  { href: "/admissions", label: "Admissions", icon: CalendarDays },
  { href: "/activity", label: "Activity", icon: Activity },
=======
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { clearAuthSession, getUserProfile } from "@/lib/auth";
import AdminInactivityLogout from "./AdminInactivityLogout";
import MfaSetupModal from "./MfaSetupModal";

const adminTabs = [
  { href: "/dashboard", label: "Staff Directory & Personnel" },
  { href: "/admissions", label: "Patient Admissions & Bed Roster" },
  { href: "/activity", label: "Audit Logs & System Activity" },
>>>>>>> Stashed changes
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
<<<<<<< Updated upstream
  const [currentHash, setCurrentHash] = useState("");

  useEffect(() => {
    // Capture the initial hash on mount
    setCurrentHash(window.location.hash);

    // Update state when the hash changes
    const handleHashChange = () => setCurrentHash(window.location.hash);
    window.addEventListener("hashchange", handleHashChange);

    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Strict active state verification
  const isLinkActive = (href: string) => {
    const [path, hash] = href.split("#");

    if (hash) {
      // Must match both path and hash (e.g., /dashboard AND #activity)
      return pathname === path && currentHash === `#${hash}`;
    }

    // Must match path exactly and ensure no hash is active (e.g., just /dashboard)
    return pathname === path && !currentHash;
  };

  return (
      <div className="min-h-screen bg-slate-100 text-slate-950">
        <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-slate-950 px-5 py-6 text-slate-300 lg:flex">
          <div className="flex items-center gap-3 px-2 text-white">
            <span className="grid size-9 place-items-center rounded-xl bg-teal-400 font-black text-slate-950">M</span>
            <span className="font-semibold tracking-tight">MediCore Admin</span>
          </div>
          <p className="mb-8 mt-10 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Workspace</p>

          <nav className="space-y-1">
            {links.map(({ href, label, icon: Icon }) => (
                <Link
                    key={href}
                    href={href}
                    // Instantly update UI on click without waiting for window event
                    onClick={() => setCurrentHash(href.includes("#") ? `#${href.split("#")[1]}` : "")}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${
                        isLinkActive(href)
                            ? "bg-white/10 text-white"
                            : "hover:bg-white/5 hover:text-white"
                    }`}
                >
                  <Icon className="size-4" /> {label}
                </Link>
            ))}
          </nav>

          <div className="mt-auto space-y-1">
            <Link href="/dashboard#settings" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-white/5 hover:text-white">
              <Settings className="size-4" /> Settings
            </Link>
            <Link href="/login" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-400 hover:bg-white/5 hover:text-white">
              <LogOut className="size-4" /> Sign out
            </Link>
          </div>
        </aside>

        <div className="lg:pl-64">
          <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur lg:px-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Hospital operations</p>
              <p className="text-sm font-semibold">Good morning, Administrator</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:inline">All systems operational</span>
              <span className="grid size-9 place-items-center rounded-full bg-teal-100 text-sm font-bold text-teal-800">AR</span>
            </div>
          </header>
          <main className="">{children}</main>
        </div>
      </div>
=======
  const router = useRouter();
  const [isMfaModalOpen, setIsMfaModalOpen] = useState(false);
  const [adminName, setAdminName] = useState("Administrator");
  const [adminStaffId, setAdminStaffId] = useState("");

  useEffect(() => {
    const profile = getUserProfile();
    if (profile.fullName) {
      setAdminName(profile.fullName);
    }
    if (profile.staffId) {
      setAdminStaffId(profile.staffId);
    }
  }, []);

  const handleSignOut = () => {
    clearAuthSession();
    router.push("/admin/login");
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#111827] font-sans antialiased flex flex-col">
      <AdminInactivityLogout timeoutMinutes={15} warningSeconds={60} />
      <MfaSetupModal isOpen={isMfaModalOpen} onClose={() => setIsMfaModalOpen(false)} />

      {/* Slim Top Hospital System Bar */}
      <header className="h-10 bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between text-[12px] shrink-0 select-none">
        {/* Left: Institution Name */}
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="font-bold text-[#111827] tracking-tight hover:opacity-85">
            MEDICORE HOSPITAL INFORMATION SYSTEM
          </Link>
          <span className="text-[#9CA3AF]">|</span>
          <span className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider">
            Administrative Operations Console
          </span>
        </div>

        {/* Right: Authenticated User & Utility Links */}
        <div className="flex items-center gap-4 text-[12px]">
          <div className="text-[#374151]">
            <span className="font-medium text-[#111827]">{adminName}</span>
            {adminStaffId && (
              <span className="font-mono text-[#6B7280] ml-1.5">[{adminStaffId}]</span>
            )}
          </div>

          <span className="text-[#D1D5DB]">|</span>

          <button
            onClick={() => setIsMfaModalOpen(true)}
            className="text-[#2563EB] hover:underline cursor-pointer"
          >
            2FA Security
          </button>

          <span className="text-[#D1D5DB]">|</span>

          <Link
            href="/terminal/workspace"
            className="text-[#4B5563] hover:text-[#111827] hover:underline cursor-pointer"
          >
            Clinical Workspace
          </Link>

          <span className="text-[#D1D5DB]">|</span>

          <button
            onClick={handleSignOut}
            className="text-[#DC2626] hover:underline font-medium cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Horizontal Administrative Navigation Strip */}
      <nav className="h-9 bg-white border-b border-[#D1D5DB] px-4 flex items-center gap-1 shrink-0 overflow-x-auto select-none">
        {adminTabs.map((tab) => {
          const isActive = pathname === tab.href;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`h-full px-3.5 flex items-center text-[12px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? "border-[#2563EB] text-[#111827] font-semibold bg-[#F9FAFB]"
                  : "border-transparent text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6]"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Main Viewport Container */}
      <main className="flex-1 p-4 max-w-[1700px] w-full mx-auto">
        {children}
      </main>
    </div>
>>>>>>> Stashed changes
  );
}
"use client";

import React from "react";
import Link from "next/link";
import { ehrTokens } from "@/lib/ehrTokens";

export default function NotFound() {
  return (
    <div
      className="min-h-screen text-slate-900 font-sans antialiased flex flex-col justify-between"
      style={{
        backgroundColor: ehrTokens.colors.pageBg,
        fontFamily: ehrTokens.typography.fontSans,
        fontSize: ehrTokens.typography.fontSizeBody,
      }}
    >
      {/* Slim EHR Header Bar */}
      <header className="bg-white border-b border-[#D1D5DB] px-4 py-2 flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <Link
            href="/terminal/workspace/patients"
            className="font-bold text-slate-900 hover:text-blue-700 tracking-tight"
          >
            MediCore EHR
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-normal">System Alert</span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <Link
            href="/terminal/workspace/patients"
            className="text-[#1D4ED8] hover:underline"
          >
            Patient Roster
          </Link>
          <span className="text-slate-300">|</span>
          <Link
            href="/dashboard"
            className="text-[#1D4ED8] hover:underline"
          >
            Admin Console
          </Link>
        </div>
      </header>

      {/* Main Grounded 404 Panel */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] max-w-xl w-full p-6 space-y-4">
          <div className="border-b border-[#E5E7EB] pb-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
              MediCore Hospital Information System · Error Registry
            </div>
            <h1 className="text-[18px] font-semibold text-slate-900 mt-1">
              404 — Resource Not Found
            </h1>
          </div>

          <p className="text-[13px] text-slate-700 leading-normal">
            The requested clinical workstation route, patient chart, or administrative resource cannot be located. The target record may have been discharged, transferred, or reassigned.
          </p>

          <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-[2px] p-3 text-xs font-mono text-slate-600 space-y-1">
            <div><span className="text-slate-400">HTTP_STATUS:</span> 404 (Unresolved Resource Target)</div>
            <div><span className="text-slate-400">DOMAIN:</span> Hospital Clinical Workstation & Administration</div>
            <div><span className="text-slate-400">RESOLUTION:</span> Verify patient MRN or staff credential ID from the directory.</div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-[#E5E7EB]">
            <Link
              href="/terminal/workspace/patients"
              className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3.5 py-1.5 rounded-[2px] text-xs font-semibold transition-colors inline-block"
            >
              Return to Patient Roster
            </Link>
            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 border border-[#D1D5DB] bg-white hover:bg-slate-50 text-slate-800 rounded-[2px] text-xs font-medium transition-colors inline-block"
            >
              Administrative Operations Console
            </Link>
          </div>
        </div>
      </main>

      {/* Slim Grounded Footer */}
      <footer className="bg-white border-t border-[#D1D5DB] px-4 py-2 flex items-center justify-between text-[11px] text-slate-500">
        <div>MediCore EHR Clinical Workstation Infrastructure</div>
        <div className="font-mono">HIPAA & HL7 Compliant Data Grid</div>
      </footer>
    </div>
  );
}

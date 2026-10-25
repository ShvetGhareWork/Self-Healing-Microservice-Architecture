"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Home,
  Stethoscope,
  Users,
  Shield,
  HelpCircle,
  PhoneCall,
  Mail,
} from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between text-slate-800 antialiased selection:bg-teal-100 selection:text-teal-900">
      {/* Top Header Bar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 group cursor-pointer"
            aria-label="MediCore Homepage"
          >
            <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-sm shadow-sm group-hover:bg-teal-800 transition-colors">
              M
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-slate-900 leading-tight">
                MediCore
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 leading-none">
                Healthcare Infrastructure
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-700 transition-colors py-1.5 px-3 rounded-md hover:bg-slate-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-12 md:py-20 flex flex-col items-center justify-center text-center">
        {/* Medical Status Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold mb-6">
          <Activity className="w-3.5 h-3.5 text-teal-600 animate-pulse" />
          <span>Error 404 · Unresolved Resource Target</span>
        </div>

        {/* Big Code & Title */}
        <h1 className="text-6xl sm:text-7xl font-extrabold text-slate-900 tracking-tight mb-4">
          4<span className="text-teal-600">0</span>4
        </h1>
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 tracking-tight mb-3">
          Clinical Resource Not Found
        </h2>
        <p className="max-w-lg text-slate-600 text-sm sm:text-base leading-relaxed mb-10">
          The workstation, bedside chart, or system page you requested does not exist or may have been transferred to an archived registry.
        </p>

        {/* Quick Recovery Destinations Grid (Light Themed) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl mb-10 text-left">
          <Link
            href="/clinical/dashboard"
            className="p-4 rounded-xl border border-slate-200 bg-white hover:border-teal-500 hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <div className="p-2 rounded-lg bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                <Stethoscope className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm text-slate-900">Clinical Terminal</span>
            </div>
            <p className="text-xs text-slate-500">
              Access inpatient roster, active bedside encounters, vitals & eMAR.
            </p>
          </Link>

          <Link
            href="/portal"
            className="p-4 rounded-xl border border-slate-200 bg-white hover:border-teal-500 hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <Users className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm text-slate-900">Patient Portal</span>
            </div>
            <p className="text-xs text-slate-500">
              Review personal health records, active prescriptions & medicines guide.
            </p>
          </Link>

          <Link
            href="/admin/dashboard"
            className="p-4 rounded-xl border border-slate-200 bg-white hover:border-teal-500 hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <div className="p-2 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-slate-800 group-hover:text-white transition-colors">
                <Shield className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm text-slate-900">Hospital Admin</span>
            </div>
            <p className="text-xs text-slate-500">
              Staff directory, admissions intake, department operations & audits.
            </p>
          </Link>
        </div>

        {/* Primary Action Button */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs tracking-wide uppercase shadow-sm transition-colors"
        >
          <Home className="w-4 h-4" />
          Return to MediCore Homepage
        </Link>
      </main>

      {/* Hospital Help & Support Footer */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-slate-400" />
            <span>Need immediate clinical technical assistance?</span>
          </div>

          <div className="flex items-center gap-6">
            <a
              href="tel:+917249832504"
              className="inline-flex items-center gap-1 text-slate-700 hover:text-teal-700 font-medium"
            >
              <PhoneCall className="w-3.5 h-3.5 text-teal-600" />
              <span>+91 (724) 983-2504</span>
            </a>

            <a
              href="mailto:support@medicore.org"
              className="inline-flex items-center gap-1 text-slate-700 hover:text-teal-700 font-medium"
            >
              <Mail className="w-3.5 h-3.5 text-teal-600" />
              <span>support@medicore.org</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

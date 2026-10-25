"use client";

import React from "react";
import { PlusCircle, Activity } from "lucide-react";

interface NoActiveEncounterBannerProps {
  onStartVisit: () => void | Promise<void>;
  isCreating: boolean;
  sectionName?: string;
}

export default function NoActiveEncounterBanner({
  onStartVisit,
  isCreating,
  sectionName = "clinical documentation",
}: NoActiveEncounterBannerProps) {
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs animate-fadeIn">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200/80 text-amber-800 flex items-center justify-center shrink-0">
          <Activity className="w-5 h-5 text-amber-700 animate-pulse" />
        </div>
        <div>
          <div className="font-bold text-sm text-amber-900 flex items-center gap-2">
            <span>No Active Bedside Visit On Record</span>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-200/70 text-amber-900 px-2 py-0.5 rounded">
              Action Required
            </span>
          </div>
          <p className="text-xs text-amber-800/90 mt-1 leading-relaxed max-w-2xl">
            To author {sectionName}, record telemetry, or dispatch physician orders, an active bedside encounter must be open for this patient.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onStartVisit}
        disabled={isCreating}
        className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl transition-colors shadow-xs disabled:opacity-60 shrink-0 cursor-pointer"
      >
        <PlusCircle className="w-4 h-4" />
        <span>{isCreating ? "Starting Bedside Visit..." : "+ Start Bedside Visit Now"}</span>
      </button>
    </div>
  );
}

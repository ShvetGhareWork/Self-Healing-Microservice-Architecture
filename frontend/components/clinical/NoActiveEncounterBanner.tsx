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
    <div className="p-3.5 rounded-[3px] bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-[3px] bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
          <Activity className="w-4 h-4 text-amber-700" />
        </div>
        <div>
          <div className="font-bold text-xs sm:text-[13px] text-amber-900 flex items-center gap-2">
            <span>No Active Bedside Visit On Record</span>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-200/80 text-amber-900 px-1.5 py-0.5 rounded-[2px]">
              Action Required
            </span>
          </div>
          <p className="text-xs text-amber-800 mt-0.5 leading-relaxed max-w-2xl">
            To author {sectionName}, record telemetry, or dispatch physician orders, an active bedside encounter must be open for this patient.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onStartVisit}
        disabled={isCreating}
        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded-[3px] transition-colors disabled:opacity-60 shrink-0 cursor-pointer"
      >
        <PlusCircle className="w-3.5 h-3.5" />
        <span>{isCreating ? "Starting Bedside Visit..." : "Start Bedside Visit Now"}</span>
      </button>
    </div>
  );
}

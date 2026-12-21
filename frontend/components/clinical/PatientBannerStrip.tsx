"use client";

import React from "react";
import { PatientDto } from "@/lib/api/patientApi";

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "UNKNOWN";
  const clean = bg
    .replace("_POSITIVE", "+")
    .replace("_NEGATIVE", "-")
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("POSITIVE", "+")
    .replace("NEGATIVE", "-")
    .replace("POS", "+")
    .replace("NEG", "-");
  return clean.toUpperCase() === "UNKNOWN" ? "UNKNOWN" : clean;
}

function calculateAge(birthDate?: string | null): string {
  if (!birthDate) return "N/A";
  try {
    const dob = new Date(birthDate);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age >= 0 ? `${age} yrs` : "N/A";
  } catch {
    return "N/A";
  }
}

interface PatientBannerStripProps {
  patient: PatientDto | null;
  patientId: string | number;
}

export default function PatientBannerStrip({
  patient,
  patientId,
}: PatientBannerStripProps) {
  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  const mrnDisplay = patient?.patientId || `#${patientId}`;
  const ageDisplay = calculateAge(patient?.birthDate);
  const formattedBlood = formatBloodGroup(patient?.bloodGroup);
  const isBloodUnknown = !patient?.bloodGroup || formattedBlood.toUpperCase() === "UNKNOWN";

  return (
    <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-2.5 px-3 flex items-center justify-between flex-wrap gap-2 text-xs text-slate-700">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-semibold text-[18px] text-slate-900 tracking-tight leading-none">
          {patientDisplayName}
        </span>
        <span className="font-mono text-[12px] text-slate-600 font-normal">
          {mrnDisplay}
        </span>
        <span className="text-slate-300">|</span>
        <span>{patient?.gender || "Unspecified"}</span>
        <span className="text-slate-300">|</span>
        <span>
          {ageDisplay} {patient?.birthDate ? `(${patient.birthDate})` : ""}
        </span>
        <span className="text-slate-300">|</span>
        <span>
          Blood Group:{" "}
          <strong className={isBloodUnknown ? "text-[#DC2626] font-bold" : "text-slate-900 font-semibold"}>
            {formattedBlood}
          </strong>
        </span>
        <span className="text-slate-300">|</span>
        <span>
          Attending:{" "}
          <strong className="font-medium text-slate-900">
            {patient?.attendingDoctorName || "Unassigned"}
          </strong>
        </span>
        <span className="text-slate-300">|</span>
        <span>
          {patient?.wardNumber || patient?.departmentName || patient?.ward || "ICU"} - Bed #{patient?.bedNumber || patient?.roomNumber || "Unassigned"}
        </span>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { usePatientWorkspace } from "./PatientWorkspaceContext";

export default function PatientBannerStrip() {
  const workspace = usePatientWorkspace();

  if (!workspace) return null;

  const {
    patient,
    isLoadingPatient,
    patientError,
    loadPatient,
    patientDisplayName,
    displayMrn,
    calculateAge,
    formatBloodGroup,
    encounters,
    selectedEncounterId,
    setSelectedEncounterId,
    handleCreateQuickEncounter,
    isCreatingEncounter,
    formatDateTime,
  } = workspace;

  if (isLoadingPatient && !patient) {
    return (
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 text-[13px] text-[#6B7280]">
        Loading patient demographics...
      </div>
    );
  }

  if (patientError && !patient) {
    return (
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 text-[13px] flex items-center justify-between">
        <span className="text-[#DC2626]">Demographics unavailable: {patientError}</span>
        <button
          onClick={() => loadPatient(true)}
          className="px-2 py-0.5 border border-[#D1D5DB] rounded-[3px] text-[12px] hover:bg-[#F3F4F6] cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!patient) return null;

  const bg = formatBloodGroup(patient.bloodGroup);
  const isBloodUnknown = !patient.bloodGroup || bg.toUpperCase() === "UNKNOWN";

  return (
    <div
      aria-label="Patient Demographics"
      className="bg-white border border-[#D1D5DB] rounded-[3px] px-3 py-2.5 shadow-none flex flex-wrap items-center justify-between gap-3 text-[13px]"
    >
      {/* Left: Demographics Strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-[18px] font-semibold text-[#111827]">
          {patientDisplayName}
        </span>
        <span className="text-[#4B5563]">
          {patient.gender || "Female"} · {calculateAge(patient.birthDate)} {patient.birthDate ? `(DOB: ${patient.birthDate})` : ""}
        </span>
        <span className="text-[#4B5563]">
          Blood:{" "}
          {isBloodUnknown ? (
            <span className="text-[#DC2626] font-semibold">UNKNOWN</span>
          ) : (
            <span className="text-[#111827] font-medium">{bg}</span>
          )}
        </span>
        <span className="text-[#4B5563]">
          Attending: <strong className="font-medium text-[#111827]">{patient.attendingDoctorName || "Dr. Edgar Reige"}</strong>
        </span>
        <span className="text-[#4B5563]">
          Ward {patient.wardNumber || "ICU"} / Bed {patient.bedNumber || "17"}
        </span>
        <span className="font-mono text-[12px] text-[#4B5563]">
          MRN: {displayMrn}
        </span>
      </div>

      {/* Right: Active Visit Selector */}
      <div className="flex items-center gap-2 text-[12px]">
        <span className="text-[#6B7280]">Active Visit:</span>
        {encounters.length > 0 ? (
          <select
            value={selectedEncounterId || ""}
            onChange={(e) => setSelectedEncounterId(e.target.value)}
            className="h-[28px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            {encounters.map((enc, idx) => (
              <option key={enc.encounterId} value={enc.encounterId}>
                Visit #{encounters.length - idx} ({formatDateTime(enc.createdAt)})
              </option>
            ))}
          </select>
        ) : (
          <button
            type="button"
            onClick={handleCreateQuickEncounter}
            disabled={isCreatingEncounter}
            className="px-2.5 py-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] transition-colors cursor-pointer disabled:opacity-50"
          >
            {isCreatingEncounter ? "Starting..." : "Start Visit"}
          </button>
        )}
      </div>
    </div>
  );
}

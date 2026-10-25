"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getPatients, PatientDto } from "@/lib/api/patientApi";
import EhrWorkstationShell from "./EhrWorkstationShell";
import { Search, RefreshCw, Loader2, Plus } from "lucide-react";

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "UNKNOWN";
  const clean = bg
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("POS", "+")
    .replace("NEG", "-")
    .replace("_POSITIVE", "+")
    .replace("_NEGATIVE", "-");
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

export default function PatientDirectory() {
  const router = useRouter();
  const [patients, setPatients] = useState<PatientDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [filterQuery, setFilterQuery] = useState<string>("");

  const loadPatients = async () => {
    setIsLoading(true);
    try {
      const data = await getPatients({ page: 0, size: 100 });
      setPatients(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load patients:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const filteredPatients = useMemo(() => {
    if (!filterQuery.trim()) return patients;
    const q = filterQuery.toLowerCase().trim();
    return patients.filter((p) => {
      const name = (p.name || `${p.firstName || ""} ${p.lastName || ""}`).toLowerCase();
      const idStr = String(p.id);
      const mrnStr = String(p.patientId || "");
      const bloodStr = (p.bloodGroup || "").toLowerCase();
      return name.includes(q) || idStr.includes(q) || mrnStr.includes(q) || bloodStr.includes(q);
    });
  }, [patients, filterQuery]);

  return (
    <EhrWorkstationShell>
      <div className="w-full space-y-3 font-sans text-slate-900">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div>
            <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
              PATIENT DIRECTORY & BEDSIDE ROSTER
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Select an inpatient record to open bedside chart, review chronological entries, and document care.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadPatients}
              disabled={isLoading}
              className="px-3 py-1.5 border border-[#D1D5DB] bg-white text-slate-700 rounded-[3px] text-xs font-medium hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={13} className={isLoading ? "animate-spin text-slate-500" : "text-slate-500"} />
              <span>Refresh Records</span>
            </button>

            <button
              onClick={() => router.push("/admissions")}
              className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-[3px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>New Patient</span>
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search by patient name, MRN, or blood group..."
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="text-[11px] text-slate-500 text-right">
            Showing {filteredPatients.length} of {patients.length} inpatient records
          </div>
        </div>

        {/* Patients Table: Dense 1px Bordered EHR Format */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
          <div className="overflow-x-auto w-full">
            {isLoading && (
              <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 size={14} className="animate-spin text-[#1D4ED8]" />
                <span>Loading patient census...</span>
              </div>
            )}
            <table className="w-full text-left border-collapse min-w-[850px]">
              <thead>
                <tr className="bg-slate-50 border-b border-[#D1D5DB] text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-3 py-2">MRN</th>
                  <th className="px-3 py-2">PATIENT NAME & AGE</th>
                  <th className="px-3 py-2">BLOOD GROUP</th>
                  <th className="px-3 py-2">WARD & BED</th>
                  <th className="px-3 py-2">ATTENDING PHYSICIAN</th>
                  <th className="px-3 py-2 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredPatients.length > 0 ? (
                  filteredPatients.map((p) => {
                    const fullName = p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim() || `Patient #${p.id}`;
                    const mrn = p.patientId || (String(p.id).startsWith("PT-") ? String(p.id) : `PT-2026-${String(p.id).padStart(4, "0")}`);
                    const blood = formatBloodGroup(p.bloodGroup);
                    const isBloodUnknown = blood.toUpperCase() === "UNKNOWN";

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-2 font-mono text-xs font-bold text-slate-900">
                          {mrn}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{fullName}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.gender || "Unspecified"} • {calculateAge(p.birthDate)} {p.birthDate ? `(${p.birthDate})` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <strong className={isBloodUnknown ? "text-[#DC2626] font-bold" : "text-slate-800 font-semibold"}>
                            {blood}
                          </strong>
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {p.wardNumber || p.ward || "ICU"} - {p.roomNumber || p.bedNumber || "Bed #17"}
                        </td>
                        <td className="px-3 py-2 text-slate-800">
                          {p.attendingDoctorName || "Dr. Edgar Reige"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Link
                            href={`/terminal/workspace/${p.patientId || p.id}`}
                            className="text-[#1D4ED8] hover:underline font-medium inline-block text-xs"
                          >
                            Bedside Chart →
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 text-xs">
                      No patient records found matching current query.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-3 py-2 border-t border-[#D1D5DB] flex items-center justify-between text-xs text-slate-500 bg-slate-50">
            <div>Showing {filteredPatients.length} active records</div>
            <div className="text-[11px] text-slate-500">Live Hospital Census</div>
          </div>
        </div>
      </div>
    </EhrWorkstationShell>
  );
}

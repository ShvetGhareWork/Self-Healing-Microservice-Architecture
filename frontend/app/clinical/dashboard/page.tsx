"use client";

import React, { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getUserProfile, UserProfile } from "@/lib/auth";
import { getPatients, PatientDto } from "@/lib/api/patientApi";
import ClinicalAppShell from "@/components/clinical/ClinicalAppShell";
import ThemedSelect from "@/components/ui/ThemedSelect";
import { Search, RefreshCw, Plus, Loader2 } from "lucide-react";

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

interface ClinicalDashboardContentProps {
  initialTab?: "all" | "active" | "my-patients";
}

function ClinicalDashboardContent({ initialTab = "all" }: ClinicalDashboardContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramTab = searchParams ? (searchParams.get("tab") as "all" | "active" | "my-patients" | null) : null;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [patients, setPatients] = useState<PatientDto[]>([]);
  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"all" | "active" | "my-patients">(
    paramTab || initialTab || "all"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedWard, setSelectedWard] = useState<string>("All Wards");

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const fetchPatients = async () => {
    setIsLoadingPatients(true);
    try {
      const data = await getPatients({ page: 0, size: 100 });
      if (Array.isArray(data)) {
        const seenIds = new Set<string | number>();
        const uniquePatients = data.filter((item) => {
          if (item?.id == null || seenIds.has(item.id)) return false;
          seenIds.add(item.id);
          return true;
        });
        setPatients(uniquePatients);
      }
    } catch (err) {
      console.error("Failed to load patients:", err);
    } finally {
      setIsLoadingPatients(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const isAssignedToMe = (p: PatientDto) => {
    if (!profile) return false;
    const profName = (profile.fullName || "").toLowerCase().trim();
    const docName = (p.attendingDoctorName || "").toLowerCase().trim();
    if (profName && docName && (docName.includes(profName) || profName.includes(docName))) {
      return true;
    }
    if (profile.staffId && p.attendingDoctorId) {
      const staffNum = profile.staffId.replace(/\D/g, "");
      if (staffNum && String(staffNum) === String(p.attendingDoctorId)) return true;
    }
    return false;
  };

  const filteredPatients = useMemo(() => {
    return patients.filter((p) => {
      const name = (p.name || `${p.firstName || ""} ${p.lastName || ""}`).toLowerCase();
      const idStr = String(p.id || "").toLowerCase();
      const mrnStr = String(p.patientId || "").toLowerCase();
      const wardStr = String(p.wardNumber || p.ward || "").toLowerCase();
      const q = searchQuery.toLowerCase().trim();

      const matchesSearch = !q || name.includes(q) || idStr.includes(q) || mrnStr.includes(q) || wardStr.includes(q);
      const matchesWard = selectedWard === "All Wards" || wardStr.includes(selectedWard.toLowerCase());

      const isAdmitted = (p.status || "").toUpperCase() === "ADMITTED" || (p.wardNumber || p.roomNumber);
      if (activeTab === "active" && !isAdmitted) return false;
      if (activeTab === "my-patients" && !isAssignedToMe(p)) return false;

      return matchesSearch && matchesWard;
    });
  }, [patients, searchQuery, selectedWard, activeTab, profile]);

  const activeInpatientsCount = useMemo(() => {
    return patients.filter(p => (p.status || "").toUpperCase() === "ADMITTED" || p.wardNumber || p.roomNumber).length;
  }, [patients]);

  const myAssignedCount = useMemo(() => {
    return patients.filter(p => isAssignedToMe(p)).length;
  }, [patients, profile]);

  return (
    <div className="w-full space-y-3 font-sans text-slate-900">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
            MEDICORE CLINICAL CENSUS & INPATIENT ROSTER
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Active bedside encounters, point-of-care chart assignments, and attending clinician allocation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchPatients}
            disabled={isLoadingPatients}
            className="px-3 py-1.5 border border-[#D1D5DB] bg-white text-slate-700 rounded-[3px] text-xs font-medium hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={13} className={isLoadingPatients ? "animate-spin text-slate-500" : "text-slate-500"} />
            <span>Refresh Roster</span>
          </button>

          <button
            onClick={() => router.push("/admissions")}
            className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-[3px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>New Admission</span>
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            TOTAL INPATIENT CENSUS
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {patients.length}
          </div>
        </div>

        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            ACTIVE BEDSIDE CASES
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {activeInpatientsCount}
          </div>
        </div>

        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            ASSIGNED TO MY CARE
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {myAssignedCount}
          </div>
        </div>
      </div>

      {/* Scope Filter Tabs */}
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] px-3 flex items-center gap-6 text-xs select-none">
        <button
          onClick={() => setActiveTab("all")}
          className={`py-2 transition-colors cursor-pointer ${
            activeTab === "all"
              ? "text-[#1D4ED8] font-bold border-b-2 border-[#1D4ED8] -mb-[1px]"
              : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
          }`}
        >
          All Inpatients ({patients.length})
        </button>
        <button
          onClick={() => setActiveTab("active")}
          className={`py-2 transition-colors cursor-pointer ${
            activeTab === "active"
              ? "text-[#1D4ED8] font-bold border-b-2 border-[#1D4ED8] -mb-[1px]"
              : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
          }`}
        >
          Active Bedside Cases ({activeInpatientsCount})
        </button>
        <button
          onClick={() => setActiveTab("my-patients")}
          className={`py-2 transition-colors cursor-pointer ${
            activeTab === "my-patients"
              ? "text-[#1D4ED8] font-bold border-b-2 border-[#1D4ED8] -mb-[1px]"
              : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
          }`}
        >
          Assigned to My Care ({myAssignedCount})
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 flex-1 max-w-lg">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient name, MRN, ward, bed..."
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <ThemedSelect
            value={selectedWard}
            onChange={(val) => setSelectedWard(val)}
            options={[
              { value: "All Wards", label: "All Wards" },
              { value: "ICU", label: "ICU" },
              { value: "Emergency", label: "Emergency" },
              { value: "General", label: "General Ward" },
              { value: "Cardiology", label: "Cardiology" },
              { value: "Maternity", label: "Maternity" },
            ]}
            className="min-w-[130px]"
          />
        </div>

        <div className="text-[11px] text-slate-500 text-right">
          Showing {filteredPatients.length} of {patients.length} inpatient records
        </div>
      </div>



      {/* Patients Roster Table: Dense 1px Bordered EHR Format */}
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
        <div className="overflow-x-auto w-full">
          {isLoadingPatients && (
            <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 size={14} className="animate-spin text-[#1D4ED8]" />
              <span>Loading patient roster...</span>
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
                filteredPatients.map((p, index) => {
                  const fullName = p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim() || `Patient #${p.id}`;
                  const mrn = p.patientId || (String(p.id).startsWith("PT-") ? String(p.id) : `PT-2026-${String(p.id).padStart(4, "0")}`);
                  const blood = formatBloodGroup(p.bloodGroup);
                  const isBloodUnknown = blood.toUpperCase() === "UNKNOWN";

                  return (
                    <tr key={`${p.id}-${index}`} className="hover:bg-slate-50/80 transition-colors">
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
          <div className="text-[11px] text-slate-500">Live Clinical Workstation Census</div>
        </div>
      </div>
    </div>
  );
}

export default function ClinicalDashboardPage({ initialTab = "all" }: { initialTab?: "all" | "active" | "my-patients" }) {
  return (
    <ClinicalAppShell activeNav="patients">
      <Suspense fallback={<div className="p-4 text-xs text-slate-500">Loading Clinical Workstation...</div>}>
        <ClinicalDashboardContent initialTab={initialTab} />
      </Suspense>
    </ClinicalAppShell>
  );
}

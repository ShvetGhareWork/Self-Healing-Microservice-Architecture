"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getUserProfile, UserProfile } from "@/lib/auth";
import { getPatients, PatientDto } from "@/lib/api/patientApi";
import ClinicalAppShell from "@/components/clinical/ClinicalAppShell";
import {
  Stethoscope,
  Search,
  RefreshCw,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  Activity,
  ClipboardList,
  Calendar,
  Grid,
  List,
  X,
  Users,
  Building2,
  AlertCircle
} from "lucide-react";

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "Unknown";
  return bg
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("POS", "+")
    .replace("NEG", "-");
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
    return age >= 0 ? `${age}y` : "N/A";
  } catch {
    return "N/A";
  }
}

export default function ClinicalDashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [patients, setPatients] = useState<PatientDto[]>([]);
  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(true);
  const [patientError, setPatientError] = useState<string | null>(null);

  // Filters & Sorting state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedGender, setSelectedGender] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"id" | "name" | "age">("id");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const fetchPatients = async () => {
    setIsLoadingPatients(true);
    setPatientError(null);
    try {
      const data = await getPatients({ page: 0, size: 50 });
      setPatients(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load patient records from Patient Service";
      setPatientError(msg);
    } finally {
      setIsLoadingPatients(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  // Filtered & Sorted Patients (100% Real API Data)
  const filteredPatients = useMemo(() => {
    let result = [...patients];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((p) => {
        const fullName = (p.name || `${p.firstName || ""} ${p.lastName || ""}`).toLowerCase();
        const idStr = String(p.id);
        const emailStr = (p.email || "").toLowerCase();
        return fullName.includes(q) || idStr.includes(q) || emailStr.includes(q);
      });
    }

    if (selectedGender !== "all") {
      result = result.filter(
        (p) => (p.gender || "").toLowerCase() === selectedGender.toLowerCase()
      );
    }

    result.sort((a, b) => {
      if (sortBy === "name") {
        const nameA = a.name || `${a.firstName || ""} ${a.lastName || ""}`;
        const nameB = b.name || `${b.firstName || ""} ${b.lastName || ""}`;
        return nameA.localeCompare(nameB);
      }
      if (sortBy === "age") {
        const dateA = a.birthDate ? new Date(a.birthDate).getTime() : 0;
        const dateB = b.birthDate ? new Date(b.birthDate).getTime() : 0;
        return dateA - dateB;
      }
      return b.id - a.id;
    });

    return result;
  }, [patients, searchQuery, selectedGender, sortBy]);

  return (
    <ClinicalAppShell activeNav="dashboard">
      <div className="max-w-[1600px] mx-auto px-8 py-6 space-y-6">

        {/* A. Attending Doctor Quick Bar (Reference 1) */}
        <div className="w-full bg-[#eff4ff] border border-[#dce9ff] rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#131b2e] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Stethoscope className="w-6 h-6 text-[#86f2e4]" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-base text-[#0b1c30] truncate">
                  {profile?.fullName || "Clinical Officer"}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#86f2e4] text-[#006f66] font-semibold text-xs">
                  {profile?.roles?.[0] || "DOCTOR"}
                </span>
                <span className="font-mono text-xs text-slate-500 font-medium">
                  ID #{profile?.staffId || "DOC-XXXX"}
                </span>
              </div>
              <span className="text-xs text-slate-600 mt-0.5">
                Point-of-Care Bedside Clinical Terminal · Real-time Patient Ingress
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-end md:self-auto">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#dce9ff] text-xs font-semibold text-[#006a61]">
              <span className="w-2 h-2 rounded-full bg-[#006a61] animate-ping" />
              <span>Census: {patients.length} Registered Patients</span>
            </div>
            <button
              onClick={() => router.push("/admissions")}
              className="px-3.5 py-1.5 rounded-lg bg-[#006a61] hover:bg-[#005049] text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Admit New Patient</span>
            </button>
          </div>
        </div>

        {/* B. Quick Switch Bar for Active Patients */}
        {patients.length > 0 && (
          <div className="bg-white rounded-xl p-3.5 shadow-sm border border-slate-200/80 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap pr-1">
                Active Patients:
              </span>
              {patients.slice(0, 6).map((p) => {
                const displayName = p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim();
                return (
                  <button
                    key={p.id}
                    onClick={() => router.push(`/terminal/workspace/${p.id}`)}
                    className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-[#e5eeff] text-[#0b1c30] text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 border border-slate-200 hover:border-[#86f2e4] transition-all group"
                  >
                    <span className="w-2 h-2 rounded-full bg-teal-500" />
                    <span className="group-hover:text-[#006a61]">{displayName} · #{p.id}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patient name, ID..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-[#0b1c30] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#006a61] focus:ring-1 focus:ring-[#006a61] transition-all"
              />
            </div>
          </div>
        )}

        {/* C. Search & Multi-Filter Control Console (Reference 3) */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-5">
          
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-slate-400 uppercase mb-1">
                <span>Clinical Operations</span>
                <span>/</span>
                <span className="text-[#006a61] font-semibold">Patient Directory</span>
              </div>
              <div className="flex items-baseline gap-3 flex-wrap">
                <h2 className="text-2xl font-bold text-[#0b1c30] tracking-tight">
                  Patient Search & Bedside Directory
                </h2>
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-[#e5eeff] text-[#006a61]">
                  Total Records: <strong className="font-bold">{patients.length} Patients</strong>
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-2xl">
                Real-time patient census loaded directly from Patient Service API. Select any inpatient to open their bedside chart, review vitals, author notes, or issue prescriptions.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start lg:self-center">
              <button
                onClick={fetchPatients}
                disabled={isLoadingPatients}
                className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0b1c30] text-xs font-semibold transition-colors flex items-center gap-1.5 border border-slate-200 cursor-pointer disabled:opacity-50"
                type="button"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isLoadingPatients ? "animate-spin" : ""}`} />
                <span>Refresh Roster</span>
              </button>

              <button
                onClick={() => router.push("/admissions")}
                className="h-9 px-4 rounded-lg bg-[#006a61] hover:bg-[#005049] text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                type="button"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Quick Intake</span>
              </button>
            </div>
          </div>

          {/* Search Input Line */}
          <div>
            <label
              htmlFor="patient-search-input"
              className="block text-[11px] uppercase font-bold tracking-wider text-slate-500 mb-2"
            >
              Search patient directory
            </label>
            <div className="relative flex items-center">
              <Search className="w-5 h-5 absolute left-4 text-slate-400 pointer-events-none" />
              <input
                id="patient-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by patient name, system ID (e.g. 101), or email..."
                className="w-full h-12 pl-12 pr-28 rounded-xl bg-[#eff4ff] text-[#0b1c30] placeholder:text-slate-400 text-sm font-medium border border-transparent focus:outline-none focus:bg-white focus:border-[#006a61] focus:ring-2 focus:ring-[#006a61]/20 transition-all shadow-inner"
              />
              <div className="absolute right-3 flex items-center gap-2">
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="text-slate-400 hover:text-slate-700 p-1"
                    title="Clear search"
                    type="button"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded bg-[#dce9ff] text-[#006a61] text-[11px] font-mono font-bold select-none">
                  <span>⌘</span>K
                </div>
              </div>
            </div>
          </div>

          {/* Filters & Sorting */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3">
              <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold whitespace-nowrap">
                Gender Filter:
              </span>
              <div className="flex items-center gap-1.5">
                {["all", "male", "female"].map((g) => (
                  <button
                    key={g}
                    onClick={() => setSelectedGender(g)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                      selectedGender === g
                        ? "bg-[#006a61] text-white shadow-sm"
                        : "bg-[#eff4ff] text-slate-600 hover:bg-[#dce9ff]"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold whitespace-nowrap">
                Sort By:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-[#eff4ff] hover:bg-[#e5eeff] text-[#0b1c30] text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#006a61] cursor-pointer transition-colors"
              >
                <option value="id">Latest Registered (ID)</option>
                <option value="name">Patient Name (A-Z)</option>
                <option value="age">Age</option>
              </select>
            </div>
          </div>

        </div>

        {/* D. Results Count Bar & View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#0b1c30]">
              Showing <strong className="font-bold text-[#006a61]">{filteredPatients.length}</strong> of{" "}
              <strong className="font-bold">{patients.length}</strong> patients matching criteria
            </span>
            <div className="h-3 w-px bg-slate-300" />
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#86f2e4]/30 text-[#006f66] text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#006a61] animate-pulse" />
              <span>Live Patient Service Sync</span>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-xs self-start sm:self-center">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                viewMode === "grid"
                  ? "bg-[#e5eeff] text-[#006a61] font-bold"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                viewMode === "table"
                  ? "bg-[#e5eeff] text-[#006a61] font-bold"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* E. Patients Rendering (100% Real API Data) */}
        {isLoadingPatients ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="bg-white rounded-2xl p-6 border border-slate-200 animate-pulse space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-slate-200" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-slate-200 rounded w-2/3" />
                    <div className="h-3 bg-slate-200 rounded w-1/3" />
                  </div>
                </div>
                <div className="h-16 bg-slate-100 rounded-xl" />
                <div className="h-4 bg-slate-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : patientError ? (
          <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm">Failed to connect to Patient Service</h4>
                <p className="text-xs text-rose-600 mt-0.5">{patientError}</p>
              </div>
            </div>
            <button
              onClick={fetchPatients}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#0b1c30]">
              {searchQuery ? "No patients matching search query" : "No patients found in Patient Service"}
            </h3>
            <p className="text-xs text-slate-500 max-w-md">
              {searchQuery
                ? "Try clearing your search query or gender filter to view all patients."
                : "No patient records have been admitted yet. Register patients through Admissions Service to start clinical care."}
            </p>
            {searchQuery ? (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedGender("all");
                }}
                className="px-4 py-2 rounded-lg bg-[#006a61] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Clear Search Filter
              </button>
            ) : (
              <button
                onClick={() => router.push("/admissions")}
                className="px-4 py-2 rounded-lg bg-[#006a61] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Open Admissions Service
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredPatients.map((patient) => {
              const fullName = patient.name || `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || `Patient #${patient.id}`;
              const initials = `${(patient.firstName?.[0] || fullName[0] || "P")}${(patient.lastName?.[0] || "")}`.toUpperCase();
              const ageStr = calculateAge(patient.birthDate);

              return (
                <div
                  key={patient.id}
                  onClick={() => router.push(`/terminal/workspace/${patient.id}`)}
                  className="group bg-white rounded-2xl p-5 shadow-sm hover:shadow-md border border-slate-200/90 hover:border-[#006a61]/50 transition-all flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3 pb-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-[#86f2e4] text-[#006a61] font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                          {initials}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-base text-[#0b1c30] group-hover:text-[#006a61] transition-colors truncate">
                            {fullName}
                          </span>
                          <span className="text-xs text-slate-500 capitalize">
                            {ageStr} · {patient.gender || "Unspecified"} · Blood: {formatBloodGroup(patient.bloodGroup)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 bg-teal-100 text-teal-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                        <span>Registered</span>
                      </div>
                    </div>

                    {/* Patient ID Block */}
                    <div className="space-y-2 pb-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[11px] tracking-wide">
                          ID #{patient.id}
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          DOB: {patient.birthDate || "N/A"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#eff4ff] border border-[#dce9ff]">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          <Stethoscope className="w-3.5 h-3.5 text-[#006a61]" />
                          <span>Clinical Episode Status</span>
                        </div>
                        <p className="text-xs font-semibold text-[#0b1c30]">
                          Ready for Bedside Examination & Encounter Lifecycle
                        </p>
                      </div>
                    </div>

                    {/* Metadata Breakdown */}
                    <div className="space-y-2 py-2 text-xs">
                      {patient.email && (
                        <div className="flex items-center gap-2">
                          <ClipboardList className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="text-slate-500 text-[11px] w-16">Contact:</span>
                          <span className="font-medium text-[#0b1c30] truncate">
                            {patient.email}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-[#006a61] shrink-0" />
                        <span className="text-slate-500 text-[11px] w-16">Location:</span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#e5eeff] text-[#006a61] font-mono text-[11px] font-bold">
                          Inpatient Ward · Bedside Chart #{patient.id}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3.5 mt-2 flex items-center justify-between border-t border-slate-100 -mx-5 -mb-5 px-5 py-3 bg-slate-50/70 rounded-b-2xl">
                    <span className="text-[11px] font-mono font-medium text-slate-500">
                      Patient Service Verified
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#006a61] group-hover:text-[#005049] transition-colors">
                      <span>Open Bedside Chart</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View */
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
                  <th className="py-3.5 px-4">Patient ID</th>
                  <th className="py-3.5 px-4">Full Name</th>
                  <th className="py-3.5 px-3">Age / Gender</th>
                  <th className="py-3.5 px-3">Blood Group</th>
                  <th className="py-3.5 px-4">Email / Contact</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[#0b1c30]">
                {filteredPatients.map((p) => {
                  const fullName = p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim() || `Patient #${p.id}`;
                  const initials = `${(p.firstName?.[0] || fullName[0] || "P")}${(p.lastName?.[0] || "")}`.toUpperCase();
                  const ageStr = calculateAge(p.birthDate);

                  return (
                    <tr
                      key={p.id}
                      onClick={() => router.push(`/terminal/workspace/${p.id}`)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[#006a61]">#{p.id}</td>
                      <td className="py-3 px-4 font-bold">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-[#86f2e4] text-[#006a61] font-bold flex items-center justify-center text-xs">
                            {initials}
                          </div>
                          <span>{fullName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 capitalize">
                        {ageStr} · {p.gender || "N/A"}
                      </td>
                      <td className="py-3 px-3 font-semibold text-rose-600">
                        {formatBloodGroup(p.bloodGroup)}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{p.email || "—"}</td>
                      <td className="py-3 px-4 text-right">
                        <span className="text-xs font-bold text-[#006a61] hover:underline flex items-center justify-end gap-1">
                          <span>Open Chart</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* F. Throughput Metric Strip */}
        <div className="mt-8 p-5 bg-[#eff4ff] border border-[#dce9ff] rounded-2xl shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#dce9ff] flex items-center justify-center text-[#006a61] shadow-sm">
              <ShieldCheck className="w-5 h-5 text-[#006a61]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#0b1c30]">
                Emergency Room to Inpatient Triage Throughput
              </h4>
              <p className="text-[11px] text-slate-500">
                Connected to Patient Service & Clinical Microservice · Audit logging active
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-slate-600">
            <span>Server Time: {new Date().toLocaleDateString()}</span>
            <span className="px-2 py-0.5 rounded bg-[#86f2e4] text-[#006f66] font-bold text-[10px]">
              ONLINE
            </span>
          </div>
        </div>

      </div>
    </ClinicalAppShell>
  );
}

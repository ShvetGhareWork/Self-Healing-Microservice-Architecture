"use client";

import React, { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
  AlertCircle,
  Bed,
  CheckCircle2,
  UserCheck,
  HeartPulse,
  Filter
} from "lucide-react";

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "Unknown";
  return bg
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("POS", "+")
    .replace("NEG", "-")
    .replace("_POSITIVE", "+")
    .replace("_NEGATIVE", "-");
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

interface ClinicalDashboardContentProps {
  initialTab?: "all" | "active" | "my-patients";
}

function isPatientAssignedToUser(p: PatientDto, prof: UserProfile | null): boolean {
  if (!prof) return false;
  const profName = (prof.fullName || "").trim().toLowerCase();
  const docName = (p.attendingDoctorName || "").trim().toLowerCase();
  if (profName && docName && (docName.includes(profName) || profName.includes(docName))) {
    return true;
  }
  if (p.attendingDoctorId !== null && p.attendingDoctorId !== undefined && prof.id !== undefined) {
    if (String(p.attendingDoctorId) === String(prof.id)) return true;
  }
  if (prof.staffId && p.attendingDoctorId !== null && p.attendingDoctorId !== undefined) {
    const num = parseInt(prof.staffId.replace(/\D/g, ""), 10);
    if (!isNaN(num) && num === Number(p.attendingDoctorId)) return true;
  }
  return false;
}

function ClinicalDashboardContent({ initialTab = "all" }: ClinicalDashboardContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramTab = searchParams ? (searchParams.get("tab") as "all" | "active" | "my-patients" | null) : null;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [patients, setPatients] = useState<PatientDto[]>([]);
  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(true);
  const [patientError, setPatientError] = useState<string | null>(null);

  // Tab & Filters state
  const [activeTab, setActiveTab] = useState<"all" | "active" | "my-patients">(
    paramTab || initialTab || "all"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedGender, setSelectedGender] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedDoctor, setSelectedDoctor] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"id" | "name" | "age" | "ward">("id");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  useEffect(() => {
    if (paramTab && (paramTab === "all" || paramTab === "active" || paramTab === "my-patients")) {
      setActiveTab(paramTab);
    }
  }, [paramTab]);

  const fetchPatients = async () => {
    setIsLoadingPatients(true);
    setPatientError(null);
    try {
      const data = await getPatients({ page: 0, size: 100 });
      setPatients(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load patient records from Clinical Services";
      setPatientError(msg);
    } finally {
      setIsLoadingPatients(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  // Compute Active Patients & Doctor-assigned counts
  const allActivePatients = useMemo(() => {
    return patients.filter((p) => {
      const st = (p.admissionStatus || "").toUpperCase();
      return st === "ADMITTED" || (!p.admissionStatus && st !== "DISCHARGED");
    });
  }, [patients]);

  const myAssignedPatients = useMemo(() => {
    return patients.filter((p) => isPatientAssignedToUser(p, profile));
  }, [patients, profile]);

  const myActiveAssignedPatients = useMemo(() => {
    return myAssignedPatients.filter((p) => {
      const st = (p.admissionStatus || "").toUpperCase();
      return st === "ADMITTED" || (!p.admissionStatus && st !== "DISCHARGED");
    });
  }, [myAssignedPatients]);

  // Unique doctors for doctor-filter dropdown
  const uniqueDoctors = useMemo(() => {
    const set = new Set<string>();
    patients.forEach((p) => {
      if (p.attendingDoctorName && p.attendingDoctorName.trim()) {
        set.add(p.attendingDoctorName.trim());
      }
    });
    return Array.from(set).sort();
  }, [patients]);

  // Filtered & Sorted Patients
  const filteredPatients = useMemo(() => {
    let result = [...patients];

    // Tab Filter
    if (activeTab === "active") {
      result = result.filter((p) => {
        const st = (p.admissionStatus || "").toUpperCase();
        return st === "ADMITTED" || (!p.admissionStatus && st !== "DISCHARGED");
      });
    } else if (activeTab === "my-patients") {
      result = result.filter((p) => isPatientAssignedToUser(p, profile));
    }

    // Doctor filter dropdown
    if (selectedDoctor !== "all") {
      result = result.filter(
        (p) => (p.attendingDoctorName || "").toLowerCase() === selectedDoctor.toLowerCase()
      );
    }

    // Admission status dropdown
    if (selectedStatus !== "all") {
      result = result.filter(
        (p) => (p.admissionStatus || "").toLowerCase() === selectedStatus.toLowerCase()
      );
    }

    // Gender filter
    if (selectedGender !== "all") {
      result = result.filter(
        (p) => (p.gender || "").toLowerCase() === selectedGender.toLowerCase()
      );
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((p) => {
        const fullName = (p.name || `${p.firstName || ""} ${p.lastName || ""}`).toLowerCase();
        const idStr = String(p.id);
        const pIdStr = (p.patientId || "").toLowerCase();
        const emailStr = (p.email || "").toLowerCase();
        const docStr = (p.attendingDoctorName || "").toLowerCase();
        const wardStr = (p.wardNumber || "").toLowerCase();
        const bedStr = (p.bedNumber || "").toLowerCase();
        const diagStr = (p.admittingDiagnosis || "").toLowerCase();
        return (
          fullName.includes(q) ||
          idStr.includes(q) ||
          pIdStr.includes(q) ||
          emailStr.includes(q) ||
          docStr.includes(q) ||
          wardStr.includes(q) ||
          bedStr.includes(q) ||
          diagStr.includes(q)
        );
      });
    }

    // Sorting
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
      if (sortBy === "ward") {
        const wardA = `${a.wardNumber || ""} ${a.bedNumber || ""}`;
        const wardB = `${b.wardNumber || ""} ${b.bedNumber || ""}`;
        return wardA.localeCompare(wardB);
      }
      return b.id - a.id;
    });

    return result;
  }, [patients, activeTab, selectedDoctor, selectedStatus, selectedGender, searchQuery, sortBy, profile]);

  const isDoctorRole =
    profile?.roles?.some((r) => r.toUpperCase().includes("DOCTOR")) || false;

  return (
    <ClinicalAppShell activeNav={activeTab === "active" ? "patients" : "dashboard"}>
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">

        {/* A. Attending Doctor Quick Bar (Matching Admin Portal) */}
        <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/60 text-teal-700 flex items-center justify-center shrink-0 shadow-2xs">
              <Stethoscope className="w-6 h-6 text-teal-600" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-base text-slate-900 truncate">
                  {profile?.fullName || "Attending Physician"}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/60 text-teal-700 font-semibold text-xs uppercase tracking-wide">
                  {isDoctorRole ? "Doctor" : profile?.roles?.[0] || "Clinician"}
                </span>
                <span className="font-mono text-xs text-slate-500 font-medium">
                  ID #{profile?.staffId || "DOC-2026-0001"}
                </span>
              </div>
              <span className="text-xs text-slate-500 mt-0.5">
                Hospital Operations & Bedside Clinical Station · Real-time patient ingress & active census
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 self-stretch sm:self-auto flex-wrap">
            {/* Hospital Census Counter */}
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "all"
                  ? "bg-slate-100 border-slate-300 text-slate-900 shadow-2xs"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-slate-500" />
              <span>Census: {patients.length} Inpatients</span>
            </button>

            {/* Active Bedside Patients Counter */}
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "active"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800 shadow-2xs"
                  : "bg-white border-slate-200 text-emerald-700 hover:bg-emerald-50/50"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Active Inpatients: {allActivePatients.length}</span>
            </button>

            {/* Doctor-Assigned Active Patients Counter */}
            <button
              type="button"
              onClick={() => setActiveTab("my-patients")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "my-patients"
                  ? "bg-teal-50 border-teal-300 text-teal-800 shadow-2xs ring-1 ring-teal-400"
                  : "bg-white border-slate-200 text-teal-700 hover:bg-teal-50/50"
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-teal-600" />
              <span>
                Assigned to Doctor:{" "}
                <strong className="text-teal-800">
                  {myActiveAssignedPatients.length || myAssignedPatients.length}
                </strong>
              </span>
            </button>

            <button
              onClick={() => router.push("/admissions")}
              className="px-3.5 py-2 bg-[#111827] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Admit Patient</span>
            </button>
          </div>
        </div>

        {/* B. Quick Switch Bar for Active Patients */}
        {allActivePatients.length > 0 && (
          <div className="bg-white rounded-xl p-3 sm:p-3.5 shadow-2xs border border-slate-200/90 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap pr-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {myActiveAssignedPatients.length > 0 ? "My Active Patients:" : "Active Bedside Inpatients:"}
              </span>

              {(myActiveAssignedPatients.length > 0 ? myActiveAssignedPatients : allActivePatients)
                .slice(0, 6)
                .map((p) => {
                  const displayName = p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim();
                  return (
                    <button
                      key={p.id}
                      onClick={() => router.push(`/terminal/workspace/${p.patientId || p.id}`)}
                      className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 text-slate-800 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 border border-slate-200 hover:border-teal-300 transition-all group cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="group-hover:text-teal-700 font-bold">
                        {displayName}
                      </span>
                      {p.wardNumber && (
                        <span className="text-[10px] text-slate-500 font-mono bg-white border border-slate-200 px-1 rounded">
                          {p.wardNumber}·#{p.bedNumber || "Bed"}
                        </span>
                      )}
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
                placeholder="Quick search patient name, ID, bed..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-1 focus:ring-teal-100 transition-all"
              />
            </div>
          </div>
        )}

        {/* C. Search & Multi-Filter Control Console */}
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-2xs border border-slate-200/90 space-y-5">
          
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-slate-400 uppercase mb-1">
                <span>ADMINISTRATION</span>
                <span>&gt;</span>
                <span className="text-teal-700">PATIENT DIRECTORY</span>
              </div>
              <div className="flex items-baseline gap-3 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Patient Search & Bedside Directory
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 border border-teal-200/60 text-teal-700">
                  Total: <strong className="font-bold">{patients.length} Inpatients</strong>
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                Real-time patient census loaded directly from Admissions & Clinical Services. Select any inpatient to open their bedside chart, review vitals, author notes, or issue prescriptions.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start lg:self-center flex-wrap">
              <button
                onClick={fetchPatients}
                disabled={isLoadingPatients}
                className="px-3.5 py-2 border border-slate-200 bg-white text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                type="button"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isLoadingPatients ? "animate-spin" : ""}`} />
                <span>Refresh Roster</span>
              </button>

              <button
                onClick={() => router.push("/admissions")}
                className="px-3.5 py-2 bg-[#111827] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer active:scale-95"
                type="button"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Quick Intake</span>
              </button>
            </div>
          </div>

          {/* Directory Scope Filter Tabs (All / Active Inpatients / Assigned to Me) */}
          <div className="inline-flex max-w-full overflow-x-auto p-1 bg-slate-100/90 rounded-lg border border-slate-200 shrink-0 gap-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                activeTab === "all"
                  ? "bg-white text-teal-800 shadow-xs border border-slate-200/60 font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Users className="w-3.5 h-3.5 text-teal-600" />
              <span>All Patients</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === "all" ? "bg-teal-50 text-teal-700" : "bg-slate-200 text-slate-700"
              }`}>
                {patients.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                activeTab === "active"
                  ? "bg-emerald-600 text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Active Patients</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === "active" ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800"
              }`}>
                {allActivePatients.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("my-patients")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                activeTab === "my-patients"
                  ? "bg-teal-700 text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>
                {profile?.fullName ? `Assigned to ${profile.fullName.split(" ")[0]}` : "Assigned to Me"}
              </span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === "my-patients" ? "bg-white/20 text-white" : "bg-cyan-100 text-cyan-800"
              }`}>
                {myAssignedPatients.length}
              </span>
            </button>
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
                placeholder="Search by patient name, system ID (e.g. PT-2026-0001, 1), attending doctor, ward, or bed..."
                className="w-full h-12 pl-12 pr-28 rounded-xl bg-white text-slate-800 placeholder:text-slate-400 text-sm font-medium border border-slate-200/90 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 transition-all shadow-2xs"
              />
              <div className="absolute right-3 flex items-center gap-2">
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    title="Clear search"
                    type="button"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-mono font-bold select-none">
                  <span>⌘</span>K
                </div>
              </div>
            </div>
          </div>

          {/* Filters & Sorting Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1 flex-wrap">
            <div className="flex items-center gap-4 flex-wrap">
              {/* Doctor Filter Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold whitespace-nowrap">
                  Doctor:
                </span>
                <select
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                  className="bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 cursor-pointer transition-colors max-w-[200px]"
                >
                  <option value="all">All Doctors ({patients.length})</option>
                  {uniqueDoctors.map((doc) => (
                    <option key={doc} value={doc}>
                      {doc}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status Filter Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold whitespace-nowrap">
                  Status:
                </span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 cursor-pointer transition-colors"
                >
                  <option value="all">All Statuses</option>
                  <option value="admitted">Admitted (Active)</option>
                  <option value="pending">Pending</option>
                  <option value="discharged">Discharged</option>
                </select>
              </div>

              {/* Gender Filter */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold whitespace-nowrap">
                  Gender:
                </span>
                <div className="flex items-center gap-1">
                  {["all", "male", "female"].map((g) => (
                    <button
                      key={g}
                      onClick={() => setSelectedGender(g)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                        selectedGender === g
                          ? "bg-teal-700 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-800"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold whitespace-nowrap">
                Sort By:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 cursor-pointer transition-colors"
              >
                <option value="id">Latest Registered (ID)</option>
                <option value="name">Patient Name (A-Z)</option>
                <option value="age">Age</option>
                <option value="ward">Ward / Bed</option>
              </select>
            </div>
          </div>

        </div>

        {/* D. Results Count Bar & View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-semibold text-slate-800">
              Showing <strong className="font-bold text-teal-700">{filteredPatients.length}</strong> of{" "}
              <strong className="font-bold">{patients.length}</strong> patients matching criteria
            </span>
            <div className="h-3 w-px bg-slate-300" />
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/60 text-emerald-700 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              <span>Live Inpatient & Clinical Service Sync</span>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs self-start sm:self-center">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === "grid"
                  ? "bg-slate-100 text-teal-800 font-bold border border-slate-200/70"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-slate-100 text-teal-800 font-bold border border-slate-200/70"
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
                <h4 className="font-bold text-sm">Failed to connect to Clinical / Patient Services</h4>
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
              {activeTab === "my-patients"
                ? "No patients currently assigned to you"
                : searchQuery
                ? "No patients matching search query"
                : "No patients found in directory"}
            </h3>
            <p className="text-xs text-slate-500 max-w-md">
              {activeTab === "my-patients"
                ? "Switch to 'All Patients' or 'Active Patients' to view all hospitalized inpatients, or admit a new patient."
                : searchQuery
                ? "Try clearing your search query or gender filter to view all patients."
                : "No patient records have been admitted yet. Register patients through Admissions Service to start clinical care."}
            </p>
            {activeTab === "my-patients" ? (
              <button
                onClick={() => setActiveTab("all")}
                className="px-4 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                View All Hospital Inpatients ({patients.length})
              </button>
            ) : searchQuery ? (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedGender("all");
                  setSelectedDoctor("all");
                  setSelectedStatus("all");
                }}
                className="px-4 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            ) : (
              <button
                onClick={() => router.push("/admissions")}
                className="px-4 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Open Admissions Service
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredPatients.map((patient) => {
              const fullName =
                patient.name ||
                `${patient.firstName || ""} ${patient.lastName || ""}`.trim() ||
                `Patient #${patient.id}`;
              const initials = `${patient.firstName?.[0] || fullName[0] || "P"}${
                patient.lastName?.[0] || ""
              }`.toUpperCase();
              const ageStr = calculateAge(patient.birthDate);
              const isAssigned = isPatientAssignedToUser(patient, profile);
              const statusStr = (patient.admissionStatus || "ADMITTED").toUpperCase();
              const isAdmitted = statusStr === "ADMITTED";

              return (
                <div
                  key={patient.id}
                  onClick={() => router.push(`/terminal/workspace/${patient.patientId || patient.id}`)}
                  className={`group bg-white rounded-2xl p-5 shadow-2xs hover:shadow-md border transition-all flex flex-col justify-between cursor-pointer ${
                    isAssigned
                      ? "border-teal-500/80 ring-1 ring-teal-500/20 hover:border-teal-600"
                      : "border-slate-200/90 hover:border-teal-600/50"
                  }`}
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3 pb-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/80 text-teal-700 font-bold text-sm flex items-center justify-center shrink-0 shadow-2xs">
                          {initials}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-base text-slate-900 group-hover:text-teal-700 transition-colors truncate">
                              {fullName}
                            </span>
                            {isAssigned && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200/60">
                                Assigned to You
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-500 capitalize">
                            {ageStr} · {patient.gender || "Unspecified"} · Blood: {formatBloodGroup(patient.bloodGroup)}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isAdmitted
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                            : statusStr === "PENDING"
                            ? "bg-amber-50 text-amber-700 border border-amber-200/60"
                            : "bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isAdmitted ? "bg-emerald-600" : "bg-amber-500"
                          }`}
                        />
                        <span>{isAdmitted ? "Active Inpatient" : statusStr}</span>
                      </div>
                    </div>

                    {/* Bed & Ward Allocation Block */}
                    <div className="space-y-2 pb-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[11px] tracking-wide border border-slate-200/60">
                          {patient.patientId || `PT-2026-${patient.id}`}
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          DOB: {patient.birthDate || "N/A"}
                        </span>
                      </div>

                      {/* Ward & Bed Highlight */}
                      <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <Bed className="w-4 h-4 text-teal-600 shrink-0" />
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Bed Assignment
                            </div>
                            <div className="text-xs font-bold text-slate-900">
                              {patient.wardNumber || "Inpatient Ward"} · Bed #{patient.bedNumber || "Unassigned"}
                            </div>
                          </div>
                        </div>

                        {patient.triageLevel && (
                          <div className="text-right">
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/60 text-[10px] font-bold">
                              {patient.triageLevel.includes("(") ? patient.triageLevel.split("(")[0].trim() : patient.triageLevel}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Metadata Breakdown */}
                    <div className="space-y-2 py-2 text-xs">
                      {/* Attending Doctor */}
                      <div className="flex items-center gap-2">
                        <Stethoscope className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="text-slate-500 text-[11px] w-20">Attending:</span>
                        <span className="font-semibold text-slate-800 truncate">
                          {patient.attendingDoctorName || "Unassigned Clinician"}
                        </span>
                      </div>

                      {/* Admitting Diagnosis */}
                      {patient.admittingDiagnosis && (
                        <div className="flex items-center gap-2">
                          <ClipboardList className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="text-slate-500 text-[11px] w-20">Diagnosis:</span>
                          <span className="font-medium text-slate-800 truncate">
                            {patient.admittingDiagnosis}
                          </span>
                        </div>
                      )}

                      {/* Contact Phone */}
                      {patient.contactNumber && (
                        <div className="flex items-center gap-2">
                          <span className="w-3.5 h-3.5 text-slate-400 shrink-0 text-center text-xs">📞</span>
                          <span className="text-slate-500 text-[11px] w-20">Contact:</span>
                          <span className="font-medium text-slate-800 truncate font-mono">
                            {patient.contactNumber}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3.5 mt-2 flex items-center justify-between border-t border-slate-100 -mx-5 -mb-5 px-5 py-3 bg-slate-50/70 rounded-b-2xl">
                    <span className="text-[11px] font-mono font-medium text-slate-500">
                      Bedside Workspace #{patient.id}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 group-hover:text-teal-800 transition-colors">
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
          <div className="bg-white rounded-2xl shadow-2xs border border-slate-200/90 overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
                  <th className="py-3.5 px-4">Patient ID</th>
                  <th className="py-3.5 px-4">Full Name</th>
                  <th className="py-3.5 px-3">Ward / Bed</th>
                  <th className="py-3.5 px-3">Attending Doctor</th>
                  <th className="py-3.5 px-3">Age / Gender</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {filteredPatients.map((p) => {
                  const fullName =
                    p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim() || `Patient #${p.id}`;
                  const initials = `${p.firstName?.[0] || fullName[0] || "P"}${
                    p.lastName?.[0] || ""
                  }`.toUpperCase();
                  const ageStr = calculateAge(p.birthDate);
                  const isAssigned = isPatientAssignedToUser(p, profile);
                  const isAdmitted = (p.admissionStatus || "ADMITTED").toUpperCase() === "ADMITTED";

                  return (
                    <tr
                      key={p.id}
                      onClick={() => router.push(`/terminal/workspace/${p.patientId || p.id}`)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-teal-700">
                        {p.patientId || `#${p.id}`}
                      </td>
                      <td className="py-3 px-4 font-bold">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200/70 text-teal-700 font-bold flex items-center justify-center text-xs">
                            {initials}
                          </div>
                          <div className="flex flex-col">
                            <span>{fullName}</span>
                            {isAssigned && (
                              <span className="text-[9px] text-teal-700 font-bold uppercase">
                                Assigned to You
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-mono text-xs font-semibold bg-slate-100 px-2 py-0.5 rounded border border-slate-200/60">
                          {p.wardNumber || "Ward"} · Bed #{p.bedNumber || "Unassigned"}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-700">
                        {p.attendingDoctorName || "Unassigned"}
                      </td>
                      <td className="py-3 px-3 capitalize">
                        {ageStr} · {p.gender || "N/A"}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isAdmitted
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                              : "bg-slate-100 text-slate-700 border border-slate-200"
                          }`}
                        >
                          {isAdmitted ? "Active" : p.admissionStatus || "Admitted"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="text-xs font-bold text-teal-700 hover:text-teal-800 flex items-center justify-end gap-1">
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
        <div className="mt-8 p-5 bg-white border border-slate-200/90 rounded-2xl shadow-2xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/70 flex items-center justify-center text-teal-700 shadow-2xs">
              <ShieldCheck className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900">
                Hospital Bedside Clinical Terminal & Active Inpatient Roster
              </h4>
              <p className="text-[11px] text-slate-500">
                Connected to MediCore Identity & Admissions Microservice · Real-time census sync
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-slate-600">
            <span>Server Time: {new Date().toLocaleDateString()}</span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200/60 text-emerald-700 font-bold text-[10px]">
              ONLINE
            </span>
          </div>
        </div>

      </div>
    </ClinicalAppShell>
  );
}

export default function ClinicalDashboardPage({
  initialTab = "all",
}: ClinicalDashboardContentProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f8f9ff]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#006a61]" />
        </div>
      }
    >
      <ClinicalDashboardContent initialTab={initialTab} />
    </Suspense>
  );
}

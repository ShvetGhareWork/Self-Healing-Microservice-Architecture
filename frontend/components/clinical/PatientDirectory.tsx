"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import { getPatients, PatientDto } from "@/lib/api/patientApi";
import InactivityLogout from "./InactivityLogout";
import {
  Stethoscope,
  LogOut,
  Search,
  RefreshCw,
  AlertCircle,
  Users,
  User,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShieldCheck,
  Calendar,
  Droplet,
  Mail,
  Activity,
  Layers,
  ArrowLeft
} from "lucide-react";

export default function PatientDirectory() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [patients, setPatients] = useState<PatientDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [page, setPage] = useState<number>(0);
  const [pageSize] = useState<number>(10);
  const [filterQuery, setFilterQuery] = useState<string>("");
  const [currentTime, setCurrentTime] = useState<string>("");

  useEffect(() => {
    setProfile(getUserProfile());

    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const loadPatients = async (targetPage: number) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await getPatients({ page: targetPage, size: pageSize });
      setPatients(Array.isArray(data) ? data : []);
      setPage(targetPage);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load patient records from Patient Service";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPatients(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/clinical/login");
  };

  const handleSelectPatient = (patientId: number) => {
    router.push(`/terminal/workspace/${patientId}`);
  };

  // Client-side filter over loaded page results
  const filteredPatients = useMemo(() => {
    if (!filterQuery.trim()) return patients;
    const q = filterQuery.toLowerCase().trim();
    return patients.filter((p) => {
      const fullName = (p.name || `${p.firstName || ""} ${p.lastName || ""}`).toLowerCase();
      const idStr = String(p.id);
      const bloodStr = (p.bloodGroup || "").toLowerCase();
      const emailStr = (p.email || "").toLowerCase();
      return (
        fullName.includes(q) ||
        idStr.includes(q) ||
        bloodStr.includes(q) ||
        emailStr.includes(q)
      );
    });
  }, [patients, filterQuery]);

  const formatBloodGroup = (bg: string | undefined): string => {
    if (!bg) return "Unknown";
    return bg
      .replace("_POSITIVE", "+")
      .replace("_NEGATIVE", "-")
      .replace("_", " ");
  };

  const calculateAge = (dobString: string | undefined): string => {
    if (!dobString) return "N/A";
    const birth = new Date(dobString);
    if (isNaN(birth.getTime())) return "N/A";
    const diff = Date.now() - birth.getTime();
    const ageDate = new Date(diff);
    const age = Math.abs(ageDate.getUTCFullYear() - 1970);
    return `${age} yrs`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-white">
      <InactivityLogout />

      {/* Point-of-Care Top Navigation Bar */}
      <header className="bg-slate-900/80 border-b border-slate-800 backdrop-blur-md sticky top-0 z-30 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-teal-500 flex items-center justify-center shadow-md shadow-cyan-500/20 border border-cyan-400/20">
            <Stethoscope className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
              MediCore Clinical Terminal
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">Bedside Point-of-Care Workspace</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/clinical/dashboard")}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-xs font-semibold text-slate-300 border border-slate-700/60 transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Station Dashboard
          </button>

          <div className="hidden md:flex items-center gap-2 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs font-mono text-cyan-400">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>{currentTime || "00:00:00"}</span>
          </div>

          <div className="flex items-center gap-3 pl-3 border-l border-slate-800">
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-200">
                {profile?.fullName || "Clinician"}
              </div>
              <div className="text-[10px] text-cyan-400 font-mono font-medium tracking-wide">
                {profile?.staffId ? `ID: ${profile.staffId}` : (profile?.roles?.[0] || "CLINICAL")}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-teal-600 text-white font-bold text-xs flex items-center justify-center shadow-sm">
              {profile?.initials || "DR"}
            </div>
            <button
              onClick={handleLogout}
              className="ml-2 p-2 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 hover:text-rose-400 text-slate-400 border border-slate-700/60 hover:border-rose-500/30 transition-all duration-200"
              title="Sign Out of Terminal"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-6">
        
        {/* Banner Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/70 border border-slate-800 p-6 rounded-2xl backdrop-blur-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                <Users className="w-3.5 h-3.5" /> Patient Directory
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                <ShieldCheck className="w-3 h-3 text-emerald-400" /> Patient Service Ingress
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-2">
              Select Patient Record
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Select an inpatient record to open bedside chart, review chronological entries, and document care.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadPatients(page)}
              disabled={isLoading}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-cyan-400" : ""}`} />
              Refresh Records
            </button>
          </div>
        </div>

        {/* Search & Scope Control Bar */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, ID, or blood group..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-all font-sans"
            />
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 w-full md:w-auto">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
            <span>Client-side filter over loaded page (Patient Service search is not backend-indexed in V1)</span>
          </div>
        </div>

        {/* Error State Banner */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-start justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-rose-200">Unable to load patient records</div>
                <div className="text-xs text-rose-300/90 mt-0.5">{errorMessage}</div>
              </div>
            </div>
            <button
              onClick={() => loadPatients(page)}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold shrink-0 transition-all"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-4 animate-pulse"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-800" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-slate-800 rounded w-3/4" />
                    <div className="h-3 bg-slate-800 rounded w-1/2" />
                  </div>
                </div>
                <div className="space-y-2 pt-2 border-t border-slate-800/60">
                  <div className="h-3 bg-slate-800 rounded w-full" />
                  <div className="h-3 bg-slate-800 rounded w-2/3" />
                </div>
                <div className="h-9 bg-slate-800 rounded-xl w-full" />
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !errorMessage && filteredPatients.length === 0 && (
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 mx-auto flex items-center justify-center">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">No patient records found</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                {filterQuery
                  ? "No loaded patient matches your filter criteria. Try adjusting your search term."
                  : "No registered patients were returned by Patient Service for this page."}
              </p>
            </div>
            {filterQuery ? (
              <button
                onClick={() => setFilterQuery("")}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-400 rounded-xl transition-all"
              >
                Clear Filter
              </button>
            ) : (
              <button
                onClick={() => loadPatients(0)}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white rounded-xl transition-all shadow-md shadow-cyan-600/20"
              >
                Reload Directory
              </button>
            )}
          </div>
        )}

        {/* Patient Cards Grid */}
        {!isLoading && !errorMessage && filteredPatients.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPatients.map((patient) => {
              const displayName =
                patient.name ||
                (patient.firstName || patient.lastName
                  ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
                  : `Patient #${patient.id}`);
              const initials = (patient.firstName?.[0] || displayName[0] || "P").toUpperCase();

              return (
                <div
                  key={patient.id}
                  className="bg-slate-900/80 border border-slate-800 hover:border-cyan-500/50 rounded-2xl p-5 flex flex-col justify-between transition-all duration-200 group shadow-lg hover:shadow-cyan-500/5"
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-cyan-600 to-teal-600 text-white font-bold text-lg flex items-center justify-center shadow-md shadow-cyan-500/20 border border-cyan-400/20 shrink-0">
                          {initials}
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-white group-hover:text-cyan-300 transition-colors">
                            {displayName}
                          </h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] font-mono text-cyan-400 font-semibold bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                              ID: #{patient.id}
                            </span>
                            <span className="text-[11px] text-slate-400 capitalize">
                              {patient.gender || "Unspecified"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Metadata Grid */}
                    <div className="mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        <span>{calculateAge(patient.birthDate)}</span>
                        <span className="text-slate-500 text-[10px]">({patient.birthDate || "DOB N/A"})</span>
                      </div>

                      <div className="flex items-center gap-1.5 text-slate-300 justify-end">
                        <Droplet className="w-3.5 h-3.5 text-rose-400" />
                        <span className="font-semibold text-rose-300">
                          {formatBloodGroup(patient.bloodGroup)}
                        </span>
                      </div>

                      {patient.email && (
                        <div className="col-span-2 flex items-center gap-1.5 text-slate-400 text-[11px] truncate pt-1">
                          <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                          <span className="truncate">{patient.email}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="mt-5 pt-3 border-t border-slate-800/60">
                    <button
                      onClick={() => handleSelectPatient(patient.id)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-gradient-to-r hover:from-cyan-600 hover:to-teal-600 border border-slate-800 hover:border-cyan-500 text-xs font-semibold text-slate-200 hover:text-white transition-all duration-200 group-hover:border-cyan-500/40"
                    >
                      <span>Open Bedside Chart</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {!isLoading && !errorMessage && patients.length > 0 && (
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs text-slate-400">
            <div>
              Showing page <strong className="text-slate-200">{page + 1}</strong> ({patients.length} records loaded from Patient Service)
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0 || isLoading}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>

              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={patients.length < pageSize || isLoading}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

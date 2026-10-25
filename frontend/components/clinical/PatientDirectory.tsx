"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getUserProfile, clearAuthSession, UserProfile } from "@/lib/auth";
import { getPatients, PatientDto } from "@/lib/api/patientApi";
import InactivityLogout from "./InactivityLogout";

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "UNKNOWN";
  const formatted = bg
    .replace("_POSITIVE", "+")
    .replace("_NEGATIVE", "-")
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("_", " ");
  return formatted || "UNKNOWN";
}

function calculateAge(dobString: string | undefined): string {
  if (!dobString) return "N/A";
  try {
    const birth = new Date(dobString);
    if (isNaN(birth.getTime())) return "N/A";
    const diff = Date.now() - birth.getTime();
    const ageDate = new Date(diff);
    const age = Math.abs(ageDate.getUTCFullYear() - 1970);
    return `${age}y`;
  } catch {
    return "N/A";
  }
}

export default function PatientDirectory() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [patients, setPatients] = useState<PatientDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [page, setPage] = useState<number>(0);
  const [pageSize] = useState<number>(10);
  const [filterQuery, setFilterQuery] = useState<string>("");

  useEffect(() => {
    setProfile(getUserProfile());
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

  const handleSelectPatient = (patientId: number | string) => {
    router.push(`/terminal/workspace/${patientId}`);
  };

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

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#111827] flex flex-col font-sans text-[13px]">
      <InactivityLogout />

      {/* Slim Top Bar (36px) */}
      <header className="h-[36px] bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Link href="/clinical/dashboard" className="font-semibold text-[13px] text-[#111827] hover:underline">
            MediCore EHR
          </Link>
          <span className="text-[#9CA3AF]">|</span>
          <span className="text-[12px] text-[#4B5563]">Patient Roster Directory</span>
        </div>

        <div className="flex items-center gap-3 text-[12px]">
          <Link
            href="/clinical/dashboard"
            className="text-[#2563EB] hover:underline"
          >
            Station Census
          </Link>
          <span className="text-[#D1D5DB]">|</span>
          <span className="text-[#4B5563]">{profile?.fullName || "Clinician"}</span>
          <span className="text-[#D1D5DB]">|</span>
          <button
            onClick={handleLogout}
            className="text-[#DC2626] hover:underline cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 space-y-3">
        
        {/* Directory Controls Panel */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
            <div>
              <h1 className="text-[16px] font-semibold text-[#111827]">
                Master Patient Index
              </h1>
              <p className="text-[12px] text-[#6B7280]">
                Hospital-wide registry ingress. Select any patient to open their clinical workspace.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadPatients(page)}
                disabled={isLoading}
                className="px-2.5 py-1 bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] text-[#374151] rounded-[3px] text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoading ? "Refreshing..." : "Refresh Records"}
              </button>
            </div>
          </div>

          {/* Search Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="w-full max-w-md">
              <input
                type="text"
                placeholder="Filter by name, MRN, or blood group..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="text-[12px] text-[#6B7280]">
              Showing <strong className="font-semibold text-[#111827]">{filteredPatients.length}</strong> loaded patients
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
              <span>{errorMessage}</span>
              <button
                onClick={() => loadPatients(page)}
                className="underline font-medium hover:text-[#991B1B] cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Table */}
          {isLoading ? (
            <div className="py-8 text-center text-[#6B7280] text-[13px]">
              Loading patient records from Patient Microservice...
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="py-8 text-center border border-[#E5E7EB] rounded-[3px] text-[#6B7280] text-[13px]">
              No patient records match the search filter.
            </div>
          ) : (
            <div className="border border-[#D1D5DB] rounded-[3px] overflow-x-auto">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-[11px] font-semibold uppercase text-[#4B5563]">
                    <th className="py-2 px-3">MRN / ID</th>
                    <th className="py-2 px-3">Patient Name</th>
                    <th className="py-2 px-3">Age / Sex</th>
                    <th className="py-2 px-3">Blood Group</th>
                    <th className="py-2 px-3">DOB</th>
                    <th className="py-2 px-3">Contact</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredPatients.map((patient) => {
                    const displayName =
                      patient.name ||
                      (patient.firstName || patient.lastName
                        ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
                        : `Patient #${patient.id}`);
                    const blood = formatBloodGroup(patient.bloodGroup);
                    const isUnknownBlood = blood === "UNKNOWN";

                    return (
                      <tr
                        key={patient.id}
                        onClick={() => handleSelectPatient(patient.patientId || patient.id)}
                        className="hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                      >
                        <td className="py-2 px-3 font-mono text-[12px] text-[#111827]">
                          {patient.patientId || `#${patient.id}`}
                        </td>
                        <td className="py-2 px-3 font-medium text-[#111827]">
                          {displayName}
                        </td>
                        <td className="py-2 px-3 text-[#4B5563]">
                          {calculateAge(patient.birthDate)} / {patient.gender?.[0]?.toUpperCase() || "—"}
                        </td>
                        <td className="py-2 px-3 font-mono text-[12px]">
                          {isUnknownBlood ? (
                            <span className="text-[#DC2626] font-semibold">UNKNOWN</span>
                          ) : (
                            <span className="text-[#111827]">{blood}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-[#4B5563]">
                          {patient.birthDate || "N/A"}
                        </td>
                        <td className="py-2 px-3 text-[#4B5563] font-mono text-[12px]">
                          {patient.contactNumber || patient.email || "—"}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span className="text-[#2563EB] hover:underline font-medium text-[12px]">
                            Open Chart →
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {!isLoading && patients.length > 0 && (
            <div className="flex items-center justify-between pt-2 text-[12px] text-[#6B7280]">
              <div>
                Page {page + 1} ({patients.length} records loaded)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0 || isLoading}
                  className="px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={patients.length < pageSize || isLoading}
                  className="px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

      </main>

      {/* Slim Bottom Footer */}
      <footer className="h-[30px] border-t border-[#D1D5DB] bg-white px-4 flex items-center justify-between text-[11px] text-[#6B7280] shrink-0">
        <span>MediCore EHR Master Patient Index</span>
        <span>Authorized Clinical Station • PHI Protected</span>
      </footer>
    </div>
  );
}

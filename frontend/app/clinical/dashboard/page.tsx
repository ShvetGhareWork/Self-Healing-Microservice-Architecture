"use client";

import React, { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getUserProfile, UserProfile } from "@/lib/auth";
import { getPatients, PatientDto } from "@/lib/api/patientApi";
import ClinicalAppShell from "@/components/clinical/ClinicalAppShell";

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "UNKNOWN";
  const formatted = bg
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("POS", "+")
    .replace("NEG", "-")
    .replace("_POSITIVE", "+")
    .replace("_NEGATIVE", "-");
  return formatted || "UNKNOWN";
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

  return (
    <ClinicalAppShell activeNav={activeTab === "active" ? "patients" : "dashboard"}>
      <div className="p-4 space-y-3 font-sans text-[13px] text-[#111827]">

        {/* 1. Attending Clinician Summary Bar */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-none">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[14px] text-[#111827]">
                  {profile?.fullName || "Attending Physician"}
                </span>
                <span className="text-[#6B7280]">·</span>
                <span className="text-[12px] text-[#4B5563]">
                  {profile?.roles?.[0] || "Clinician"}
                </span>
                <span className="text-[#6B7280]">·</span>
                <span className="font-mono text-[12px] text-[#4B5563]">
                  ID: {profile?.staffId || "DOC-2026-0001"}
                </span>
              </div>
              <p className="text-[12px] text-[#6B7280] mt-0.5">
                Hospital Operations & Bedside Clinical Station
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[12px] text-[#4B5563] flex-wrap">
            <span className="font-medium">
              Total Inpatients: <strong className="font-semibold text-[#111827]">{patients.length}</strong>
            </span>
            <span className="text-[#D1D5DB]">|</span>
            <span className="font-medium">
              Active: <strong className="font-semibold text-[#111827]">{allActivePatients.length}</strong>
            </span>
            <span className="text-[#D1D5DB]">|</span>
            <span className="font-medium">
              Assigned to Doctor: <strong className="font-semibold text-[#111827]">{myActiveAssignedPatients.length || myAssignedPatients.length}</strong>
            </span>
            <button
              onClick={() => router.push("/admissions")}
              className="ml-2 px-3 py-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] transition-colors cursor-pointer"
            >
              Admit Patient
            </button>
          </div>
        </div>

        {/* 2. Main Census & Roster Panel */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[#111827]">
                Patient Roster & Bedside Directory
              </h2>
              <p className="text-[12px] text-[#6B7280]">
                Real-time hospitalized patient census. Select a patient to open bedside chart.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchPatients}
                disabled={isLoadingPatients}
                className="px-2.5 py-1 bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] text-[#374151] rounded-[3px] text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoadingPatients ? "Refreshing..." : "Refresh Roster"}
              </button>
            </div>
          </div>

          {/* Scope Tabs (Flat text tabs with 2px blue underline) */}
          <div className="flex items-center gap-4 border-b border-[#D1D5DB]">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`pb-2 text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === "all"
                  ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              All Inpatients ({patients.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`pb-2 text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === "active"
                  ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              Active Bedside ({allActivePatients.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("my-patients")}
              className={`pb-2 text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === "my-patients"
                  ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              Assigned to Me ({myAssignedPatients.length})
            </button>
          </div>

          {/* Search & Filters Row */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 pt-1">
            <div className="flex-1 max-w-md">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, MRN, ward, bed, diagnosis..."
                className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap text-[12px]">
              <div className="flex items-center gap-1.5">
                <span className="text-[#6B7280]">Doctor:</span>
                <select
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                  className="h-[30px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="all">All Doctors</option>
                  {uniqueDoctors.map((doc) => (
                    <option key={doc} value={doc}>
                      {doc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[#6B7280]">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="h-[30px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="all">All</option>
                  <option value="admitted">Admitted</option>
                  <option value="discharged">Discharged</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[#6B7280]">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="h-[30px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="id">Latest Registered</option>
                  <option value="name">Patient Name</option>
                  <option value="age">Age</option>
                  <option value="ward">Ward / Bed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Results Summary Line */}
          <div className="text-[12px] text-[#6B7280]">
            Showing <strong className="font-semibold text-[#111827]">{filteredPatients.length}</strong> of {patients.length} inpatient records
          </div>

          {/* Error Banner */}
          {patientError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
              <span>Failed to load patient records: {patientError}</span>
              <button
                type="button"
                onClick={fetchPatients}
                className="underline font-medium hover:text-[#991B1B] cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Roster Table */}
          {isLoadingPatients ? (
            <div className="py-8 text-center text-[#6B7280] text-[13px]">
              Loading inpatient roster...
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="py-8 text-center border border-[#E5E7EB] rounded-[3px] text-[#6B7280] text-[13px]">
              No patients match current filter criteria.
            </div>
          ) : (
            <div className="border border-[#D1D5DB] rounded-[3px] overflow-x-auto">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-[11px] font-semibold uppercase text-[#4B5563]">
                    <th className="py-2 px-3">MRN</th>
                    <th className="py-2 px-3">Patient Name</th>
                    <th className="py-2 px-3">Age / Sex</th>
                    <th className="py-2 px-3">Blood Group</th>
                    <th className="py-2 px-3">Ward & Bed</th>
                    <th className="py-2 px-3">Attending</th>
                    <th className="py-2 px-3">Admitting Diagnosis</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredPatients.map((patient) => {
                    const fullName =
                      patient.name ||
                      `${patient.firstName || ""} ${patient.lastName || ""}`.trim() ||
                      `Patient #${patient.id}`;
                    const ageStr = calculateAge(patient.birthDate);
                    const isAssigned = isPatientAssignedToUser(patient, profile);
                    const blood = formatBloodGroup(patient.bloodGroup);
                    const isUnknownBlood = blood === "UNKNOWN";
                    const isAdmitted = (patient.admissionStatus || "ADMITTED").toUpperCase() === "ADMITTED";

                    return (
                      <tr
                        key={patient.id}
                        onClick={() => router.push(`/terminal/workspace/${patient.patientId || patient.id}`)}
                        className="hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                      >
                        <td className="py-2 px-3 font-mono text-[12px] text-[#111827]">
                          {patient.patientId || `#${patient.id}`}
                        </td>
                        <td className="py-2 px-3 font-medium text-[#111827]">
                          <span>{fullName}</span>
                          {isAssigned && (
                            <span className="ml-1.5 text-[11px] font-normal text-[#2563EB]">
                              [My Patient]
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-[#4B5563]">
                          {ageStr} / {patient.gender?.[0]?.toUpperCase() || "—"}
                        </td>
                        <td className="py-2 px-3 font-mono text-[12px]">
                          {isUnknownBlood ? (
                            <span className="text-[#DC2626] font-semibold">UNKNOWN</span>
                          ) : (
                            <span className="text-[#111827]">{blood}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-[#111827]">
                          {patient.wardNumber || "Ward"} · Bed {patient.bedNumber || "—"}
                        </td>
                        <td className="py-2 px-3 text-[#4B5563]">
                          {patient.attendingDoctorName || "Unassigned"}
                        </td>
                        <td className="py-2 px-3 text-[#4B5563] max-w-[200px] truncate">
                          {patient.admittingDiagnosis || "—"}
                        </td>
                        <td className="py-2 px-3 text-[12px]">
                          <span className={isAdmitted ? "text-[#16A34A] font-medium" : "text-[#6B7280]"}>
                            {isAdmitted ? "Active" : patient.admissionStatus || "Discharged"}
                          </span>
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

          <div className="pt-2 flex items-center justify-between text-[11px] text-[#6B7280]">
            <span>MediCore Clinical Workstation • Inpatient Roster</span>
            <span>Protected Health Information • HIPAA Compliant</span>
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
        <div className="min-h-screen flex items-center justify-center bg-[#F3F4F6] text-[#6B7280] text-[13px]">
          Loading Inpatient Census...
        </div>
      }
    >
      <ClinicalDashboardContent initialTab={initialTab} />
    </Suspense>
  );
}

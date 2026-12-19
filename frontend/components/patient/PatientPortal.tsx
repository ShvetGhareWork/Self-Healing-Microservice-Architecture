"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Info,
  LogOut,
  RefreshCw,
  PhoneCall,
  Mail,
  ShieldCheck,
  Calendar,
  User,
} from "lucide-react";
import { getUserProfile } from "@/lib/auth";
import {
  getPatientEncounters,
  getEncounterTimeline,
  getPatientPortalSummary,
  PatientPortalSummaryDto,
  searchMedicines,
  getMedicineById,
  EncounterDto,
  MedicineSearchResult,
  MedicineDetail,
} from "@/lib/api/clinicalApi";
import { getPatientById, PatientDto } from "@/lib/api/patientApi";
import MedicineSearchAutocomplete from "@/components/clinical/MedicineSearchAutocomplete";
import DiagnosticPdfModal from "@/components/clinical/DiagnosticPdfModal";

interface PrescribedMedicineDisplay {
  prescriptionItemId?: string;
  catalogCode?: string;
  medicationDisplay: string;
  doseValue: number;
  doseUnit: string;
  route: string;
  frequency?: string;
  duration?: string;
  authorStaffId?: string;
  prescribedAt: string;
  encounterId: string;
  safetyInfo?: MedicineDetail | null;
}

export default function PatientPortal() {
  const [patientId, setPatientId] = useState<number>(1);
  const [patientIdentifier, setPatientIdentifier] = useState<string>("PT-2026-0001");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [patient, setPatient] = useState<PatientDto | null>(null);

  // Active navigation
  const [activeTab, setActiveTab] = useState<
    "REPORTS" | "PRESCRIPTIONS" | "CARE_SUMMARY" | "ENCYCLOPEDIA" | "VISITS"
  >("REPORTS");

  // Portal summary state (verified labs, vitals, diagnoses/discharge)
  const [portalSummary, setPortalSummary] = useState<PatientPortalSummaryDto | null>(null);
  const [viewerDoc, setViewerDoc] = useState<{ id: string; name?: string | null } | null>(null);

  // Auto-authenticate if user signed in via /login with a PATIENT token
  useEffect(() => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("token");
      if (token) {
        const profile = getUserProfile(token);
        if (profile?.roles?.includes("PATIENT")) {
          setIsAuthenticated(true);
        }
      }
    }
  }, []);

  // Prescriptions state
  const [prescriptions, setPrescriptions] = useState<PrescribedMedicineDisplay[]>([]);
  const [isLoadingRx, setIsLoadingRx] = useState<boolean>(false);
  const [expandedRxId, setExpandedRxId] = useState<string | null>(null);

  // Encounters state
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);

  // Search Encyclopedia state
  const [encyclopediaSearch, setEncyclopediaSearch] = useState<string>("");
  const [selectedEncyclopediaMed, setSelectedEncyclopediaMed] = useState<MedicineDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);

  // Sign-in handler
  const handleSignIn = async (targetId: number = 1) => {
    setPatientId(targetId);
    setIsAuthenticated(true);
  };

  // Load patient details and clinical prescriptions
  useEffect(() => {
    if (!isAuthenticated) return;

    let isMounted = true;
    async function loadPatientData() {
      setIsLoadingRx(true);
      try {
        // 1. Fetch patient profile
        try {
          const p = await getPatientById(patientId);
          if (isMounted) setPatient(p);
        } catch {
          const currentProfile = getUserProfile();
          const fallbackName = currentProfile?.fullName || "Admitted Patient";
          const fallbackFirst = fallbackName.split(" ")[0] || "Patient";
          const fallbackLast = fallbackName.split(" ").slice(1).join(" ") || "";
          if (isMounted) {
            setPatient({
              id: patientId,
              patientId: patientIdentifier,
              firstName: fallbackFirst,
              lastName: fallbackLast,
              name: fallbackName,
              email: currentProfile?.email || "patient@medicore.org",
              gender: "UNSPECIFIED",
              birthDate: "1995-01-01",
              bloodGroup: "UNKNOWN",
              wardNumber: "General Inpatient",
              bedNumber: "Bed #1",
              admittingDiagnosis: "Under Inpatient Observation",
              attendingDoctorName: "Attending Clinical Team",
            });
          }
        }

        // 2. Fetch encounters
        // 2. Fetch unified patient portal summary (verified diagnostics, prescriptions, vitals, diagnoses/discharge)
        try {
          const summary = await getPatientPortalSummary(patientId);
          if (isMounted) {
            setPortalSummary(summary);
            setEncounters(
              (summary.encounters || []).map((e) => ({
                encounterId: e.encounterId,
                patientId,
                createdAt: e.createdAt,
                createdBy: { userId: 0, staffId: "PHYSICIAN", role: "DOCTOR" },
              }))
            );
            setPrescriptions(
              (summary.prescriptions || []).map((rx) => ({
                prescriptionItemId: rx.entryId,
                medicationDisplay: rx.medicationDisplay,
                doseValue: Number(rx.doseValue || 0),
                doseUnit: rx.doseUnit,
                route: rx.route,
                frequency: rx.frequency || undefined,
                duration: rx.duration || undefined,
                authorStaffId: rx.prescribedByStaffId || undefined,
                prescribedAt: rx.prescribedAt,
                encounterId: "",
              }))
            );
          }
          if (isMounted) setIsLoadingRx(false);
          return;
        } catch {
          // Fallback to clinical encounter timeline if staff is previewing
        }

        const encPage = await getPatientEncounters(patientId);
        const encList = encPage.items || [];
        if (isMounted) setEncounters(encList);

        // 3. Fetch prescription timeline entries from visits
        const gatheredRx: PrescribedMedicineDisplay[] = [];

        for (const enc of encList) {
          try {
            const timelineRes = await getEncounterTimeline(enc.encounterId);
            const timeline = timelineRes.items || [];
            const rxEntries = timeline.filter((e) => e.type === "PRESCRIPTION");

            for (const rx of rxEntries) {
              const content = typeof rx.content === "object" && rx.content !== null
                ? (rx.content as Record<string, unknown>)
                : {};

              if (Array.isArray(content.items)) {
                for (const it of content.items) {
                  const itemObj = it as Record<string, unknown>;
                  gatheredRx.push({
                    prescriptionItemId: itemObj.prescriptionItemId ? String(itemObj.prescriptionItemId) : undefined,
                    catalogCode: itemObj.catalogCode ? String(itemObj.catalogCode) : undefined,
                    medicationDisplay: String(itemObj.medicationDisplay || "Medication"),
                    doseValue: Number(itemObj.doseValue || 0),
                    doseUnit: String(itemObj.doseUnit || "mg"),
                    route: String(itemObj.route || "ORAL"),
                    frequency: itemObj.frequency ? String(itemObj.frequency) : undefined,
                    duration: itemObj.duration ? String(itemObj.duration) : undefined,
                    authorStaffId: rx.author?.staffId,
                    prescribedAt: rx.recordedAt,
                    encounterId: enc.encounterId,
                  });
                }
              }
            }
          } catch (err) {
            console.error("Error reading encounter timeline:", err);
          }
        }

        if (isMounted) {
          setPrescriptions(gatheredRx);
        }
      } catch (err) {
        console.error("Failed to load patient prescriptions:", err);
      } finally {
        if (isMounted) setIsLoadingRx(false);
      }
    }

    loadPatientData();
    return () => { isMounted = false; };
  }, [isAuthenticated, patientId, patientIdentifier]);

  // Expand prescription to load detailed pharmacological safety info
  const handleToggleRxDetails = async (rx: PrescribedMedicineDisplay) => {
    const rxKey = rx.prescriptionItemId || rx.medicationDisplay;
    if (expandedRxId === rxKey) {
      setExpandedRxId(null);
      return;
    }

    setExpandedRxId(rxKey);

    if (!rx.safetyInfo) {
      try {
        let detail: MedicineDetail | null = null;
        if (rx.catalogCode && rx.catalogCode.startsWith("MED-")) {
          const medId = parseInt(rx.catalogCode.replace("MED-", ""), 10);
          if (!isNaN(medId)) {
            detail = await getMedicineById(medId);
          }
        }

        if (!detail) {
          const matches = await searchMedicines(rx.medicationDisplay, 1);
          if (matches.length > 0) {
            detail = await getMedicineById(matches[0].medicineId);
          }
        }

        if (detail) {
          setPrescriptions((prev) =>
            prev.map((p) =>
              (p.prescriptionItemId || p.medicationDisplay) === rxKey
                ? { ...p, safetyInfo: detail }
                : p
            )
          );
        }
      } catch (err) {
        console.error("Error fetching safety details for prescription:", err);
      }
    }
  };

  // Select medicine in Encyclopedia
  const handleSelectEncyclopediaMedicine = async (med: MedicineSearchResult) => {
    setIsLoadingDetail(true);
    try {
      const detail = await getMedicineById(med.medicineId);
      setSelectedEncyclopediaMed(detail);
    } catch (err) {
      console.error("Failed to load medicine detail:", err);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // --- VIEW 1: AUTHENTICATION SCREEN ---
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex flex-col justify-between font-sans">
        <header className="h-10 bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between text-xs shrink-0">
          <span className="font-semibold text-slate-800 tracking-tight">
            MediCore EHR | Inpatient Health Portal
          </span>
          <Link href="/login" className="text-[#1D4ED8] hover:underline text-xs font-semibold">
            Staff Sign In &rarr;
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                <ShieldCheck className="size-4 text-[#1D4ED8]" />
                Inpatient Portal Gateway
              </div>
              <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
                Patient Access
              </span>
            </div>

            <div className="space-y-1 mb-4">
              <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                Review Inpatient Care Plan
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                Enter your Medical Record Number (MRN) or registered patient identifier to access active prescriptions and bedside records.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                  Patient Identifier / Medical Record Number (MRN)
                </label>
                <div className="relative">
                  <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={patientIdentifier}
                    onChange={(e) => setPatientIdentifier(e.target.value)}
                    placeholder="e.g. PT-2026-0001"
                    className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSignIn(1)}
                className="w-full mt-2 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-xs py-2 rounded-[3px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-none"
              >
                <span>Access Clinical Plan & Prescriptions</span>
                <ArrowRight className="size-3.5" />
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E5E7EB] text-center text-[11px] text-slate-500">
              HIPAA Compliant · Point-of-Care Health Record Synchronization
            </div>
          </div>
        </main>

        <footer className="h-9 bg-white border-t border-[#D1D5DB] px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <div>© {new Date().getFullYear()} MediCore Healthcare Information Systems</div>
          <div>Inpatient Services Support</div>
        </footer>
      </div>
    );
  }

  // --- VIEW 2: AUTHENTICATED PATIENT PORTAL ---
  return (
    <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex flex-col justify-between font-sans">
      {/* Slim Top Bar Header */}
      <header className="h-10 bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800 tracking-tight">
            MediCore EHR | Inpatient Health Portal
          </span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-700 border border-[#D1D5DB]">
            Patient Station
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-slate-700 font-medium">
            {patient?.name || "Admitted Patient"}
          </span>
          <span className="text-slate-300">|</span>
          <button
            onClick={() => setIsAuthenticated(false)}
            className="text-slate-600 hover:text-slate-900 text-xs font-semibold hover:underline cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Patient Banner Strip */}
      <div className="bg-white border-b border-[#D1D5DB] px-4 py-2 text-xs shrink-0">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-900">
              {patient?.name || "Admitted Patient"}
            </span>
            <span className="text-slate-500">
              {patient?.gender || "UNSPECIFIED"} · DOB: {patient?.birthDate || "1995-01-01"} · Blood Group: <strong className="text-slate-800">{patient?.bloodGroup || "O+"}</strong>
            </span>
          </div>
          <div className="flex items-center gap-4 text-slate-600 text-[11px]">
            <span>
              Attending: <strong className="text-slate-800 font-semibold">{patient?.attendingDoctorName || "Dr. Sharma"}</strong>
            </span>
            <span>
              Location: <strong className="text-slate-800 font-semibold">{patient?.wardNumber || "Ward 3B"} · {patient?.bedNumber || "Bed 14"}</strong>
            </span>
            <span>
              Diagnosis: <strong className="text-slate-800 font-semibold">{patient?.admittingDiagnosis || "Under Observation"}</strong>
            </span>
            <span className="font-mono text-slate-500">
              MRN: {patient?.patientId || "PT-2026-0001"}
            </span>
          </div>
        </div>
      </div>

      {/* Flat Tabs Strip */}
      <div className="bg-white border-b border-[#D1D5DB] px-4 shrink-0 overflow-x-auto">
        <div className="max-w-7xl mx-auto flex items-center gap-6 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setActiveTab("REPORTS")}
            className={`py-2 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === "REPORTS"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Lab &amp; Diagnostic Reports ({portalSummary?.verifiedDiagnostics?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("PRESCRIPTIONS")}
            className={`py-2 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === "PRESCRIPTIONS"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Prescriptions ({prescriptions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("CARE_SUMMARY")}
            className={`py-2 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === "CARE_SUMMARY"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Vitals &amp; Care Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ENCYCLOPEDIA")}
            className={`py-2 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === "ENCYCLOPEDIA"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Medicine Search &amp; Safety Guide
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("VISITS")}
            className={`py-2 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === "VISITS"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Care Encounters ({encounters.length})
          </button>
        </div>
      </div>

      {/* Main Workspace Body */}
      <main className="max-w-7xl mx-auto px-4 py-4 w-full flex-1 space-y-4">
        {/* TAB 0: VERIFIED LAB & DIAGNOSTIC REPORTS */}
        {activeTab === "REPORTS" && (
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Verified Laboratory &amp; Diagnostic Reports
                </h2>
                <p className="text-[11px] text-slate-500">
                  Pathologist-verified diagnostic results, condition summaries, and printable PDF soft copies.
                </p>
              </div>
              <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
                PATHOLOGIST VERIFIED
              </span>
            </div>

            {isLoadingRx ? (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <RefreshCw className="size-4 animate-spin mx-auto text-[#1D4ED8]" />
                <p className="text-xs">Loading verified diagnostic reports...</p>
              </div>
            ) : (portalSummary?.verifiedDiagnostics?.length || 0) > 0 ? (
              <div className="space-y-3">
                {portalSummary!.verifiedDiagnostics.map((rep) => (
                  <div
                    key={rep.orderEntryId}
                    className="border border-[#D1D5DB] rounded-[3px] bg-white overflow-hidden"
                  >
                    <div className="bg-[#F9FAFB] border-b border-[#D1D5DB] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{rep.requestedItem}</span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                            VERIFIED
                          </span>
                          {rep.hasCriticalValue && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-red-50 text-[#DC2626] border border-red-300 font-bold">
                              CRITICAL ALERT
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {rep.orderKind} · Verified by {rep.verifiedByStaffId || "Pathologist"} ·{" "}
                          {rep.verifiedAt ? new Date(rep.verifiedAt).toLocaleString() : ""}
                        </div>
                      </div>

                      {rep.documentId && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewerDoc({ id: rep.documentId!, name: rep.documentFileName })
                          }
                          className="px-3 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          View / Print Soft Copy (PDF)
                        </button>
                      )}
                    </div>

                    <div className="p-3.5 space-y-2.5 text-xs">
                      {rep.clinicalSummary && (
                        <div className="p-2.5 rounded-[3px] bg-blue-50/70 border border-blue-200 text-slate-800">
                          <span className="font-mono text-[10px] font-bold uppercase text-[#1D4ED8] block mb-0.5">
                            Condition Summary
                          </span>
                          {rep.clinicalSummary}
                        </div>
                      )}

                      {rep.impression && (
                        <div className="p-2.5 rounded-[3px] bg-emerald-50 border border-emerald-200 text-slate-800">
                          <span className="font-mono text-[10px] font-bold uppercase text-emerald-800 block mb-0.5">
                            Pathologist Impression
                          </span>
                          {rep.impression}
                        </div>
                      )}

                      {rep.results && rep.results.length > 0 && (
                        <div className="border border-[#D1D5DB] rounded-[3px] overflow-x-auto">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-[10px] font-bold uppercase text-slate-600">
                                <th className="px-3 py-1.5">Parameter</th>
                                <th className="px-3 py-1.5">Value</th>
                                <th className="px-3 py-1.5">Unit</th>
                                <th className="px-3 py-1.5">Reference Range</th>
                                <th className="px-3 py-1.5">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E5E7EB]">
                              {rep.results.map((r, i) => (
                                <tr key={i}>
                                  <td className="px-3 py-1.5 font-semibold text-slate-900">{r.parameter}</td>
                                  <td className="px-3 py-1.5 font-mono text-slate-900">{r.value}</td>
                                  <td className="px-3 py-1.5 text-slate-600">{r.unit}</td>
                                  <td className="px-3 py-1.5 font-mono text-slate-500">{r.referenceRange}</td>
                                  <td className="px-3 py-1.5">
                                    <span
                                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border ${
                                        r.flag === "CRITICAL"
                                          ? "bg-red-50 text-[#DC2626] border-red-300"
                                          : r.flag === "HIGH" || r.flag === "LOW"
                                          ? "bg-amber-50 text-amber-800 border-amber-300"
                                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      }`}
                                    >
                                      {r.flag}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-[#D1D5DB] rounded-[3px] p-6 text-center text-xs text-slate-500 bg-[#F9FAFB]">
                No verified laboratory or diagnostic reports are available yet.
              </div>
            )}
          </div>
        )}

        {/* TAB: VITALS & CARE SUMMARY */}
        {activeTab === "CARE_SUMMARY" && (
          <div className="space-y-4">
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 space-y-3">
              <div className="pb-2 border-b border-[#E5E7EB] flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Latest Recorded Vitals
                </h2>
                {portalSummary?.latestVitals?.recordedAt && (
                  <span className="font-mono text-[10px] text-slate-500">
                    Recorded {new Date(portalSummary.latestVitals.recordedAt).toLocaleString()}
                  </span>
                )}
              </div>

              {portalSummary?.latestVitals?.vitals ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {Object.entries(portalSummary.latestVitals.vitals)
                    .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
                    .map(([k, v]) => (
                      <div key={k} className="p-2.5 rounded-[3px] border border-[#D1D5DB] bg-[#F9FAFB]">
                        <div className="text-[10px] font-bold uppercase text-slate-500">
                          {k.replace(/([A-Z])/g, " $1")}
                        </div>
                        <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">
                          {String(v)}
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="p-4 text-xs text-slate-500 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px]">
                  No vitals recorded yet for your active visits.
                </div>
              )}
            </div>

            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 space-y-3">
              <div className="pb-2 border-b border-[#E5E7EB]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Diagnoses, Treatment Plans &amp; Discharge Summaries
                </h2>
              </div>

              {(portalSummary?.diagnosesAndDischarge?.length || 0) > 0 ? (
                <div className="space-y-2.5">
                  {portalSummary!.diagnosesAndDischarge.map((item) => (
                    <div
                      key={item.entryId}
                      className="p-3 rounded-[3px] border border-[#D1D5DB] bg-[#F9FAFB] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-blue-50 text-[#1D4ED8] border border-blue-200">
                          {item.type.replace(/_/g, " ")}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {item.authorStaffId} · {new Date(item.recordedAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-slate-800 space-y-0.5 pt-1">
                        {Object.entries(item.content).map(([k, v]) => (
                          <div key={k}>
                            <span className="font-semibold text-slate-700 capitalize">
                              {k.replace(/([A-Z])/g, " $1")}:{" "}
                            </span>
                            <span>{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-xs text-slate-500 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px]">
                  No diagnoses or discharge summaries recorded yet.
                </div>
              )}
            </div>
          </div>
        )}
        {/* TAB 1: PRESCRIPTIONS */}
        {activeTab === "PRESCRIPTIONS" && (
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Active Inpatient Medications
                </h2>
                <p className="text-[11px] text-slate-500">
                  Doctor-prescribed medication orders for this inpatient admission.
                </p>
              </div>
              <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
                e-Prescription Attested
              </span>
            </div>

            {isLoadingRx ? (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <RefreshCw className="size-4 animate-spin mx-auto text-[#1D4ED8]" />
                <p className="text-xs">Loading verified prescription records...</p>
              </div>
            ) : prescriptions.length > 0 ? (
              <div className="border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-[11px] font-bold text-slate-700 uppercase">
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Medication</th>
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Dosage & Route</th>
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Frequency</th>
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Duration</th>
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Prescribed By</th>
                      <th className="py-2 px-3 text-right">Guidance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prescriptions.map((rx, idx) => {
                      const rxKey = rx.prescriptionItemId || rx.medicationDisplay;
                      const isExpanded = expandedRxId === rxKey;
                      const safety = rx.safetyInfo;

                      return (
                        <React.Fragment key={idx}>
                          <tr className={`border-b border-[#D1D5DB] hover:bg-slate-50 ${isExpanded ? "bg-blue-50/20" : ""}`}>
                            <td className="py-2.5 px-3 border-r border-[#D1D5DB]">
                              <div className="font-semibold text-slate-900">{rx.medicationDisplay}</div>
                              {rx.catalogCode && (
                                <div className="text-[10px] font-mono text-slate-500">{rx.catalogCode}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#D1D5DB] font-mono">
                              {rx.doseValue} {rx.doseUnit} · {rx.route}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#D1D5DB]">
                              {rx.frequency || "As directed"}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#D1D5DB]">
                              {rx.duration || "Course ongoing"}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#D1D5DB]">
                              <div>Dr. {rx.authorStaffId || "Attending"}</div>
                              <div className="text-[10px] text-slate-400">
                                {new Date(rx.prescribedAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleToggleRxDetails(rx)}
                                className="px-2.5 py-1 rounded-[3px] border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#1D4ED8] transition-colors cursor-pointer"
                              >
                                {isExpanded ? "Hide Details" : "Safety Info"}
                              </button>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="border-b border-[#D1D5DB] bg-[#F9FAFB]">
                              <td colSpan={6} className="p-3">
                                {safety ? (
                                  <div className="space-y-2 text-xs">
                                    <div className="flex items-center justify-between font-bold text-slate-900 pb-1 border-b border-[#E5E7EB]">
                                      <span>Pharmacological Profile: {safety.name}</span>
                                      {safety.manufacturerName && (
                                        <span className="text-[11px] font-normal text-slate-500">
                                          Manufacturer: {safety.manufacturerName}
                                        </span>
                                      )}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      <div>
                                        <span className="font-semibold text-slate-800">Active Salts / Ingredients: </span>
                                        <span className="text-slate-600">
                                          {safety.shortComposition1} {safety.shortComposition2 ? `+ ${safety.shortComposition2}` : ""}
                                        </span>
                                      </div>
                                      {safety.uses && safety.uses.length > 0 && (
                                        <div>
                                          <span className="font-semibold text-slate-800">Prescribed Uses: </span>
                                          <span className="text-slate-600">{safety.uses.join(", ")}</span>
                                        </div>
                                      )}
                                    </div>
                                    {safety.sideEffects && (
                                      <div className="p-2.5 bg-red-50 border border-red-200 rounded-[3px] text-red-800 text-[11px]">
                                        <strong className="block font-bold mb-0.5">Known Side Effects:</strong>
                                        <p>{safety.sideEffects}</p>
                                        <p className="mt-1 text-[10px] text-red-600 italic">
                                          Inform attending nurses immediately if you experience dizziness, rashes, or shortness of breath.
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 text-slate-500 text-xs py-1">
                                    <RefreshCw className="size-3 animate-spin text-[#1D4ED8]" />
                                    <span>Retrieving drug encyclopedia safety profile...</span>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="border border-[#D1D5DB] rounded-[3px] p-6 text-center text-xs text-slate-500 bg-[#F9FAFB]">
                No active prescription orders recorded for this patient encounter yet.
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MEDICINE ENCYCLOPEDIA */}
        {activeTab === "ENCYCLOPEDIA" && (
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-4">
            <div className="pb-2 border-b border-[#E5E7EB]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                National Pharmaceutical Safety Database
              </h2>
              <p className="text-[11px] text-slate-500">
                Search verified medications to inspect approved indications, active compositions, and safety warnings.
              </p>
            </div>

            <div className="max-w-xl space-y-1">
              <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Search by Brand or Active Salt
              </label>
              <MedicineSearchAutocomplete
                value={encyclopediaSearch}
                onChange={setEncyclopediaSearch}
                onSelectMedicine={(med) => handleSelectEncyclopediaMedicine(med)}
                placeholder="Search medication (e.g. Augmentin, Paracetamol, Azithromycin)..."
              />
            </div>

            {isLoadingDetail && (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <RefreshCw className="size-4 animate-spin mx-auto text-[#1D4ED8]" />
                <p className="text-xs">Loading pharmacological record...</p>
              </div>
            )}

            {selectedEncyclopediaMed && !isLoadingDetail && (
              <div className="p-4 bg-[#F9FAFB] rounded-[3px] border border-[#D1D5DB] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between pb-2 border-b border-[#D1D5DB] gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">{selectedEncyclopediaMed.name}</h3>
                    <p className="text-[11px] text-slate-500">
                      Manufacturer: {selectedEncyclopediaMed.manufacturerName || "Pharmaceutical Manufacturer"} · Packaging: {selectedEncyclopediaMed.packSizeLabel || "Standard pack"}
                    </p>
                  </div>
                  {selectedEncyclopediaMed.price && (
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Indicative Price</span>
                      <div className="text-sm font-bold text-slate-900">₹{selectedEncyclopediaMed.price.toFixed(2)}</div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="font-semibold text-slate-800 block">Active Ingredients / Composition:</span>
                    <span className="text-slate-600">
                      {selectedEncyclopediaMed.shortComposition1}
                      {selectedEncyclopediaMed.shortComposition2 ? ` + ${selectedEncyclopediaMed.shortComposition2}` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800 block">Therapeutic Classification:</span>
                    <span className="text-slate-600">
                      {selectedEncyclopediaMed.therapeuticClass || "Standard Class"}
                      {selectedEncyclopediaMed.actionClass ? ` (${selectedEncyclopediaMed.actionClass})` : ""}
                    </span>
                  </div>
                </div>

                {selectedEncyclopediaMed.uses && selectedEncyclopediaMed.uses.length > 0 && (
                  <div>
                    <span className="font-semibold text-slate-800 block mb-1">Approved Clinical Indications:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedEncyclopediaMed.uses.map((u, i) => (
                        <span key={i} className="px-2 py-0.5 bg-blue-50 text-[#1D4ED8] border border-blue-200 rounded-[2px] text-[11px] font-medium">
                          {u}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedEncyclopediaMed.sideEffects && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-[3px] text-red-800 text-[11px] space-y-1">
                    <span className="font-bold flex items-center gap-1.5">
                      <AlertCircle className="size-3.5 text-red-600" /> Documented Side Effects:
                    </span>
                    <p>{selectedEncyclopediaMed.sideEffects}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CARE VISITS */}
        {activeTab === "VISITS" && (
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-4">
            <div className="pb-2 border-b border-[#E5E7EB]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Care Encounters & Bedside Rounds
              </h2>
              <p className="text-[11px] text-slate-500">
                Recorded clinical admissions and physician bedside consultations.
              </p>
            </div>

            {encounters.length > 0 ? (
              <div className="border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-[11px] font-bold text-slate-700 uppercase">
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Encounter ID</th>
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Type</th>
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Recorded By</th>
                      <th className="py-2 px-3 border-r border-[#D1D5DB]">Timestamp</th>
                      <th className="py-2 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {encounters.map((enc, idx) => (
                      <tr key={enc.encounterId} className="border-b border-[#D1D5DB] hover:bg-slate-50">
                        <td className="py-2.5 px-3 border-r border-[#D1D5DB] font-mono font-semibold text-slate-900">
                          #{enc.encounterId.slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#D1D5DB]">
                          Inpatient Round
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#D1D5DB]">
                          Dr. {enc.createdBy?.staffId || "Physician"}
                        </td>
                        <td className="py-2.5 px-3 border-r border-[#D1D5DB] font-mono text-slate-600">
                          {new Date(enc.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
                            Completed
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="border border-[#D1D5DB] rounded-[3px] p-6 text-center text-xs text-slate-500 bg-[#F9FAFB]">
                No recorded care visits found for this patient ID.
              </div>
            )}
          </div>
        )}
      </main>

      {/* Slim Light-Themed Footer */}
      <footer className="h-10 bg-white border-t border-[#D1D5DB] px-4 flex flex-wrap items-center justify-between text-xs text-slate-500 shrink-0 gap-2">
        <div>© {new Date().getFullYear()} MediCore Systems · Hospital Inpatient Record Portal</div>
        <div className="flex items-center gap-4 text-[11px]">
          <a href="tel:+917249832504" className="text-slate-700 hover:text-[#1D4ED8] inline-flex items-center gap-1">
            <PhoneCall className="size-3" /> Inpatient Help: +91 724-983-2504
          </a>
          <span className="text-slate-300">|</span>
          <a href="mailto:support@medicore.org" className="text-slate-700 hover:text-[#1D4ED8] inline-flex items-center gap-1">
            <Mail className="size-3" /> support@medicore.org
          </a>
        </div>
      </footer>
      <DiagnosticPdfModal
        documentId={viewerDoc?.id || null}
        fileName={viewerDoc?.name}
        onClose={() => setViewerDoc(null)}
      />
    </div>
  );
}

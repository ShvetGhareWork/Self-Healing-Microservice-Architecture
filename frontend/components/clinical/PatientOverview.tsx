"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUserProfile, UserProfile } from "@/lib/auth";
import { getPatientById, PatientDto } from "@/lib/api/patientApi";
import {
  getPatientEncounters,
  createEncounter,
  getEncounterTimeline,
  getEncounterFlags,
  getFlagResponses,
  respondToFlag,
  EncounterDto,
  ClinicalEntryDto,
} from "@/lib/api/clinicalApi";
import EhrWorkstationShell from "./EhrWorkstationShell";
import PatientWorkspaceTabBar from "./PatientWorkspaceTabBar";
import {
  parseEntryContent,
  highlightClinicalTerms,
  ClinicalFormattedText,
  ClinicalEntryContentRenderer,
} from "./ClinicalTextFormatter";
import { ehrTokens } from "@/lib/ehrTokens";

interface PatientOverviewProps {
  patientId: string | number;
}

export default function PatientOverview({ patientId }: PatientOverviewProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Patient Demographics State (Patient Service)
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [fullProfile, setFullProfile] = useState<Record<string, any> | null>(null);
  const [isLoadingPatient, setIsLoadingPatient] = useState<boolean>(true);
  const [patientError, setPatientError] = useState<string | null>(null);

  // Encounter History State (Clinical Service)
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const [isLoadingEncounters, setIsLoadingEncounters] = useState<boolean>(true);
  const [encountersError, setEncountersError] = useState<string | null>(null);

  // Selected Encounter Details (Clinical Service)
  const [timelineEntries, setTimelineEntries] = useState<ClinicalEntryDto[]>([]);
  const [flags, setFlags] = useState<ClinicalEntryDto[]>([]);
  const [flagResponses, setFlagResponses] = useState<Record<string, ClinicalEntryDto[]>>({});
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  // Filter State: "ALL" | "DOCTOR" | "NURSE" | "VITALS" | "ORDERS" | "FLAGS"
  const [timelineFilter, setTimelineFilter] = useState<string>("ALL");

  // Create Encounter Modal State
  const [isNewEncounterModalOpen, setIsNewEncounterModalOpen] = useState<boolean>(false);
  const [newEncounterDepartment, setNewEncounterDepartment] = useState<string>("Inpatient Ward");
  const [newEncounterReason, setNewEncounterReason] = useState<string>("Bedside Point-of-Care Evaluation");
  const [isCreatingEncounter, setIsCreatingEncounter] = useState<boolean>(false);
  const [createEncounterError, setCreateEncounterError] = useState<string | null>(null);

  // Doctor Flag Response Modal State
  const [respondingToFlag, setRespondingToFlag] = useState<ClinicalEntryDto | null>(null);
  const [flagResponseText, setFlagResponseText] = useState<string>("");
  const [flagResponsePlan, setFlagResponsePlan] = useState<string>("");
  const [isSubmittingResponse, setIsSubmittingResponse] = useState<boolean>(false);
  const [responseError, setResponseError] = useState<string | null>(null);

  // Session Initialization
  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  // 1. Fetch Patient Demographics & Full Intake Profile
  const loadPatient = useCallback(async () => {
    setIsLoadingPatient(true);
    setPatientError(null);
    try {
      const p = await getPatientById(patientId);
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
      try {
        const res = await fetch(`${apiBase}/patients/${patientId}/full-profile`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (res.ok) {
          const fp = await res.json();
          setFullProfile(fp);
          if ((!p.bloodGroup || p.bloodGroup === "UNKNOWN") && fp.bloodGroupType) {
            p.bloodGroup = fp.bloodGroupType;
          }
        }
      } catch {
        // Optional full-profile enrichment
      }
      setPatient(p);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load patient demographics";
      setPatientError(msg);
    } finally {
      setIsLoadingPatient(false);
    }
  }, [patientId]);

  // 2. Fetch Encounters
  const loadEncounters = useCallback(async () => {
    setIsLoadingEncounters(true);
    setEncountersError(null);
    try {
      const res = await getPatientEncounters(patientId, 0, 50);
      const items = res.items || [];
      setEncounters(items);
      if (items.length > 0 && !selectedEncounterId) {
        setSelectedEncounterId(items[0].encounterId);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load patient encounters";
      setEncountersError(msg);
    } finally {
      setIsLoadingEncounters(false);
    }
  }, [patientId, selectedEncounterId]);

  useEffect(() => {
    loadPatient();
    loadEncounters();
  }, [loadPatient, loadEncounters]);

  // 3. Fetch Timeline & Flags when selectedEncounterId changes
  const loadTimelineAndFlags = useCallback(async (encounterId: string) => {
    setIsLoadingTimeline(true);
    setTimelineError(null);
    try {
      const [timelineRes, flagsRes] = await Promise.all([
        getEncounterTimeline(encounterId, 0, 100),
        getEncounterFlags(encounterId),
      ]);

      setTimelineEntries(timelineRes.items || []);
      setFlags(flagsRes || []);

      if (flagsRes && flagsRes.length > 0) {
        const responsesMap: Record<string, ClinicalEntryDto[]> = {};
        await Promise.all(
          flagsRes.map(async (flag) => {
            try {
              const resps = await getFlagResponses(encounterId, flag.entryId);
              responsesMap[flag.entryId] = resps;
            } catch {
              responsesMap[flag.entryId] = [];
            }
          })
        );
        setFlagResponses(responsesMap);
      } else {
        setFlagResponses({});
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load encounter timeline";
      setTimelineError(msg);
    } finally {
      setIsLoadingTimeline(false);
    }
  }, []);

  useEffect(() => {
    if (selectedEncounterId) {
      loadTimelineAndFlags(selectedEncounterId);
    } else {
      setTimelineEntries([]);
      setFlags([]);
      setFlagResponses({});
    }
  }, [selectedEncounterId, loadTimelineAndFlags]);

  // Handle Create Encounter
  const handleCreateEncounter = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingEncounter(true);
    setCreateEncounterError(null);
    try {
      const newEnc = await createEncounter(patientId, {
        externalReferences: {
          department: newEncounterDepartment,
          reason: newEncounterReason,
        },
      });
      setIsNewEncounterModalOpen(false);
      setEncounters((prev) => [newEnc, ...prev]);
      setSelectedEncounterId(newEnc.encounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setCreateEncounterError(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  // Handle Doctor Response to Flag
  const handleSubmitFlagResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondingToFlag || !selectedEncounterId) return;
    setIsSubmittingResponse(true);
    setResponseError(null);
    try {
      await respondToFlag(selectedEncounterId, respondingToFlag.entryId, {
        flagEntryId: respondingToFlag.entryId,
        entryType: "CONSULTATION",
        response: flagResponseText,
        plan: flagResponsePlan || undefined,
      });

      setRespondingToFlag(null);
      setFlagResponseText("");
      setFlagResponsePlan("");

      await loadTimelineAndFlags(selectedEncounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record doctor response";
      setResponseError(msg);
    } finally {
      setIsSubmittingResponse(false);
    }
  };

  // Helpers
  const formatBloodGroup = (bg: string | undefined): { text: string; isUnknown: boolean } => {
    if (!bg || bg.toUpperCase() === "UNKNOWN") return { text: "UNKNOWN", isUnknown: true };
    const formatted = bg
      .replace("_POSITIVE", "+")
      .replace("_NEGATIVE", "-")
      .replace("POS", "+")
      .replace("NEG", "-")
      .replace("_", " ");
    return { text: formatted, isUnknown: false };
  };

  const calculateAgeAndDob = (dobString: string | undefined): string => {
    if (!dobString) return "DOB: N/A";
    const birth = new Date(dobString);
    if (isNaN(birth.getTime())) return dobString;
    const diff = Date.now() - birth.getTime();
    const age = Math.abs(new Date(diff).getUTCFullYear() - 1970);
    const ymd = dobString.includes("T") ? dobString.split("T")[0] : dobString;
    return `${age} yrs (${ymd})`;
  };

  const formatDateTime = (isoString: string | undefined): string => {
    if (!isoString) return "N/A";
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Filtered timeline entries
  const filteredTimeline = useMemo(() => {
    if (timelineFilter === "ALL") return timelineEntries;
    if (timelineFilter === "DOCTOR") return timelineEntries.filter((e) => e.author?.role === "DOCTOR");
    if (timelineFilter === "NURSE") return timelineEntries.filter((e) => e.author?.role === "NURSE");
    if (timelineFilter === "VITALS") return timelineEntries.filter((e) => e.type === "VITALS");
    if (timelineFilter === "FLAGS") return timelineEntries.filter((e) => e.type === "FLAG_FOR_DOCTOR");
    if (timelineFilter === "ORDERS") {
      return timelineEntries.filter((e) =>
        ["PRESCRIPTION", "LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER"].includes(e.type)
      );
    }
    return timelineEntries;
  }, [timelineEntries, timelineFilter]);

  // Summary Data Extraction
  const activeDiagnoses = useMemo(() => {
    const list: string[] = [];
    timelineEntries.forEach((e) => {
      const content = parseEntryContent(e.content);
      if (e.type === "DIAGNOSIS") {
        const diag = content.primaryDiagnosis || content.diagnosis || content.text;
        if (diag && !list.includes(String(diag))) list.push(String(diag));
      } else if (e.type === "CONSULTATION" && content.diagnosis) {
        const diag = content.diagnosis.diagnosis || content.diagnosis;
        if (diag && !list.includes(String(diag))) list.push(String(diag));
      }
    });
    if (list.length === 0 && patient?.admittingDiagnosis) {
      list.push(patient.admittingDiagnosis);
    }
    return list;
  }, [timelineEntries, patient]);

  const latestVitals = useMemo(() => {
    const vitals = timelineEntries.filter((e) => e.type === "VITALS");
    return vitals.length > 0 ? vitals[0] : null;
  }, [timelineEntries]);

  const activeOrders = useMemo(() => {
    const orders: string[] = [];
    timelineEntries.forEach((e) => {
      const content = parseEntryContent(e.content);
      if (e.type === "PRESCRIPTION") {
        if (Array.isArray(content.items)) {
          content.items.forEach((it: any) => {
            if (it.medicationDisplay) orders.push(String(it.medicationDisplay));
          });
        } else if (content.medicationDisplay) {
          orders.push(String(content.medicationDisplay));
        }
      } else if (["LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER"].includes(e.type)) {
        const item = content.requestedItem || content.orderName || content.indication;
        if (item) orders.push(String(item));
      }
    });
    return orders;
  }, [timelineEntries]);

  const isDoctor = useMemo(() => {
    return profile?.roles?.includes("DOCTOR") || false;
  }, [profile]);

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  const mrn = patient?.patientId || (String(patientId).startsWith("PT-") ? String(patientId) : `#${patientId}`);
  const blood = formatBloodGroup(patient?.bloodGroup);

  return (
    <EhrWorkstationShell>
      {/* 1. Flat Tabs with active 2px underline & single breadcrumb row */}
      <PatientWorkspaceTabBar
        patientId={patientId}
        activeTab="overview"
        patientName={patientDisplayName}
        mrn={mrn}
      />

      {/* 2. Patient Banner Strip (Grounded, compact strip, no avatar, no floating card) */}
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-2.5 px-3 flex items-center justify-between flex-wrap gap-2 text-xs text-slate-700">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-[18px] text-slate-900 tracking-tight leading-none">
            {patientDisplayName}
          </span>
          <span className="font-mono text-[12px] text-slate-600 font-normal">
            {mrn}
          </span>
          <span className="text-slate-300">|</span>
          <span>{patient?.gender || "Unspecified"}</span>
          <span className="text-slate-300">|</span>
          <span>{calculateAgeAndDob(patient?.birthDate)}</span>
          <span className="text-slate-300">|</span>
          <span>
            Blood Group:{" "}
            {blood.isUnknown ? (
              <strong className="font-bold text-[#DC2626]">UNKNOWN</strong>
            ) : (
              <strong className="font-semibold text-slate-900">{blood.text}</strong>
            )}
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
            {patient?.wardNumber || patient?.departmentName || "ICU"} - Bed #{patient?.bedNumber || "Unassigned"}
          </span>
        </div>
      </div>

      {/* 3. Clinical Visits Section: Small plain table with normal rectangular button */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Clinical Visits</h2>
          <button
            type="button"
            onClick={() => setIsNewEncounterModalOpen(true)}
            className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold px-3 py-1.5 rounded-[2px] transition-colors cursor-pointer"
          >
            Start New Visit
          </button>
        </div>

        <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
          {isLoadingEncounters ? (
            <div className="p-3 text-xs text-slate-500">Loading visits...</div>
          ) : encounters.length === 0 ? (
            <div className="p-3 text-xs text-slate-500">
              No clinical visits recorded. Click &ldquo;Start New Visit&rdquo; to begin documenting bedside care.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-slate-600 font-semibold text-[11px]">
                    <th className="py-1.5 px-3">Visit Number</th>
                    <th className="py-1.5 px-3">Date & Time</th>
                    <th className="py-1.5 px-3">Doctor / Staff ID</th>
                    <th className="py-1.5 px-3">Reason / Department</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {encounters.map((enc, idx) => {
                    const isLatest = idx === 0;
                    const isSelected = selectedEncounterId === enc.encounterId;
                    const visitNum = encounters.length - idx;
                    const reason = (enc.externalReferences?.reason as string) || "Bedside Point-of-Care Evaluation";

                    return (
                      <tr
                        key={enc.encounterId}
                        onClick={() => setSelectedEncounterId(enc.encounterId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#EFF6FF] text-slate-900"
                            : "hover:bg-[#F3F4F6] text-slate-800"
                        }`}
                      >
                        <td className="py-2 px-3">
                          {isLatest ? (
                            <span className="font-bold text-[#1D4ED8]">
                              Visit #{visitNum} [Latest]
                            </span>
                          ) : (
                            <span className="font-medium text-slate-800">
                              Visit #{visitNum}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                          {formatDateTime(enc.createdAt)}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                          {enc.createdBy?.staffId || "DOC-2026-0001"}
                        </td>
                        <td className="py-2 px-3 text-slate-700">
                          {reason}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 4. Summary Blocks: Single bordered panel divided into 4 columns with thin rules */}
      <section className="bg-white border border-[#D1D5DB] rounded-[3px] grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB] text-xs">
        {/* Column 1: Active Diagnoses */}
        <div className="p-3 space-y-1">
          <h3 className="font-bold text-[12px] text-slate-900">Active Diagnoses</h3>
          {activeDiagnoses.length === 0 ? (
            <p className="text-slate-500">No active diagnoses.</p>
          ) : (
            <ul className="space-y-1 text-slate-800">
              {activeDiagnoses.map((d, i) => (
                <li key={i} className="leading-snug">{d}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Column 2: Latest Vitals */}
        <div className="p-3 space-y-1">
          <h3 className="font-bold text-[12px] text-slate-900">Latest Vitals</h3>
          {!latestVitals ? (
            <p className="text-slate-500">No vitals recorded.</p>
          ) : (() => {
            const c = parseEntryContent(latestVitals.content);
            const vitalsLines: string[] = [];
            if (c.systolic && c.diastolic) vitalsLines.push(`BP: ${c.systolic}/${c.diastolic} mmHg`);
            else if (c.bloodPressure) vitalsLines.push(`BP: ${c.bloodPressure}`);
            if (c.heartRate) vitalsLines.push(`HR: ${c.heartRate} bpm`);
            if (c.spo2) vitalsLines.push(`SpO2: ${c.spo2}%`);
            if (c.temperature) vitalsLines.push(`Temp: ${c.temperature} °C`);
            if (c.respiratoryRate) vitalsLines.push(`RR: ${c.respiratoryRate} /min`);

            return vitalsLines.length > 0 ? (
              <ul className="space-y-1 text-slate-800 font-mono text-[11px]">
                {vitalsLines.map((vl, i) => (
                  <li key={i}>{vl}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">No vitals recorded.</p>
            );
          })()}
        </div>

        {/* Column 3: Active Orders */}
        <div className="p-3 space-y-1">
          <h3 className="font-bold text-[12px] text-slate-900">Active Orders</h3>
          {activeOrders.length === 0 ? (
            <p className="text-slate-500">No active orders.</p>
          ) : (
            <ul className="space-y-1 text-slate-800">
              {activeOrders.slice(0, 5).map((ord, i) => (
                <li key={i} className="leading-snug">{ord}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Column 4: Urgent Flags */}
        <div className="p-3 space-y-1">
          <h3 className="font-bold text-[12px] text-slate-900">Urgent Flags</h3>
          {flags.length === 0 ? (
            <p className="text-slate-500">No urgent flags.</p>
          ) : (
            <ul className="space-y-1 text-xs">
              {flags.map((f) => {
                const c = parseEntryContent(f.content);
                const isUrgent = c.priority === "URGENT" || c.priority === "STAT" || f.type === "FLAG_FOR_DOCTOR";
                return (
                  <li key={f.entryId} className={isUrgent ? "text-[#DC2626] font-semibold" : "text-slate-800"}>
                    {c.message || c.text || "Clinical flag raised"}
                    {isDoctor && (
                      <button
                        onClick={() => setRespondingToFlag(f)}
                        className="ml-2 text-xs text-[#1D4ED8] hover:underline font-normal cursor-pointer"
                      >
                        [Respond]
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* 4b. Comprehensive Admission & Medical Profile (from Patient Service) */}
      {fullProfile && (
        <section className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 text-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
              Patient Admission &amp; Medical Profile
            </h2>
            <div className="flex items-center gap-2 font-mono text-[11px] text-slate-600">
              {fullProfile.uhid && <span>UHID: <strong>{fullProfile.uhid}</strong></span>}
              {fullProfile.idType && fullProfile.idNumber && (
                <span>· {fullProfile.idType}: {fullProfile.idNumber}</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <div className="font-semibold text-slate-800">Contacts &amp; Address</div>
              <div>Mobile: <strong>{fullProfile.primaryMobile || patient?.contactNumber || "N/A"}</strong>{fullProfile.alternateMobile ? ` / ${fullProfile.alternateMobile}` : ""}</div>
              <div>Language: {fullProfile.preferredLanguage || "N/A"} · Marital: {fullProfile.maritalStatus || "N/A"}</div>
              {fullProfile.profileDetails?.addresses?.permanent && (
                <div className="text-slate-600">
                  Address:{" "}
                  {[
                    fullProfile.profileDetails.addresses.permanent.houseFlatNo,
                    fullProfile.profileDetails.addresses.permanent.streetLocality,
                    fullProfile.profileDetails.addresses.permanent.cityVillage,
                    fullProfile.profileDetails.addresses.permanent.state,
                    fullProfile.profileDetails.addresses.permanent.pinCode,
                  ]
                    .filter(Boolean)
                    .join(", ") || "N/A"}
                </div>
              )}
              {Array.isArray(fullProfile.profileDetails?.emergencyContacts) &&
                fullProfile.profileDetails.emergencyContacts.length > 0 && (
                  <div className="text-slate-700 pt-1">
                    Emergency:{" "}
                    {fullProfile.profileDetails.emergencyContacts
                      .map((ec: any) => `${ec.name} (${ec.relationship}) ${ec.primaryPhone || ""}`)
                      .join(" | ")}
                  </div>
                )}
            </div>

            <div className="space-y-1">
              <div className="font-semibold text-slate-800">Medical History &amp; Allergies</div>
              <div>
                Allergy Status:{" "}
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border ${
                    fullProfile.profileDetails?.medicalHistory?.allergyStatus === "HAS_ALLERGIES"
                      ? "bg-red-50 text-red-800 border-red-300 font-bold"
                      : "bg-slate-50 text-slate-700 border-slate-300"
                  }`}
                >
                  {fullProfile.profileDetails?.medicalHistory?.allergyStatus || "UNKNOWN"}
                </span>
              </div>
              {fullProfile.profileDetails?.medicalHistory?.allergyDetails && (
                <div className="text-red-700 font-medium">
                  {fullProfile.profileDetails.medicalHistory.allergyDetails}
                </div>
              )}
              {fullProfile.profileDetails?.medicalHistory?.existingConditions && (
                <div className="text-slate-700">
                  Conditions: {fullProfile.profileDetails.medicalHistory.existingConditions}
                </div>
              )}
              {fullProfile.profileDetails?.medicalHistory?.currentMedications && (
                <div className="text-slate-700">
                  Medications: {fullProfile.profileDetails.medicalHistory.currentMedications}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="font-semibold text-slate-800">Triage Vitals, Special Needs &amp; Belongings</div>
              {fullProfile.profileDetails?.clinicalAssessment && (
                <div className="font-mono text-[11px] text-slate-700">
                  {[
                    fullProfile.profileDetails.clinicalAssessment.bp && `BP: ${fullProfile.profileDetails.clinicalAssessment.bp}`,
                    fullProfile.profileDetails.clinicalAssessment.hr && `HR: ${fullProfile.profileDetails.clinicalAssessment.hr}`,
                    fullProfile.profileDetails.clinicalAssessment.spo2 && `SpO2: ${fullProfile.profileDetails.clinicalAssessment.spo2}%`,
                    fullProfile.profileDetails.clinicalAssessment.temp && `Temp: ${fullProfile.profileDetails.clinicalAssessment.temp}`,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No admission vitals captured"}
                </div>
              )}
              {fullProfile.profileDetails?.specialRequirements?.dietaryRestrictions && (
                <div className="text-slate-700">
                  Diet / Special: {fullProfile.profileDetails.specialRequirements.dietaryRestrictions}
                </div>
              )}
              {fullProfile.profileDetails?.belongings?.items && (
                <div className="text-slate-600">
                  Belongings: {fullProfile.profileDetails.belongings.items}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 5. Clinical Entry Stream: Table-like list with plain text filter row */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-bold text-slate-900">Clinical Entry Stream</h2>

          {/* Simple text links filters */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 select-none">
            <span>Filter:</span>
            {[
              { id: "ALL", label: "All" },
              { id: "DOCTOR", label: "Doctor" },
              { id: "NURSE", label: "Nurse" },
              { id: "VITALS", label: "Vitals" },
              { id: "ORDERS", label: "Orders" },
              { id: "FLAGS", label: "Flags" },
            ].map((f, i, arr) => (
              <React.Fragment key={f.id}>
                <button
                  type="button"
                  onClick={() => setTimelineFilter(f.id)}
                  className={`cursor-pointer ${
                    timelineFilter === f.id
                      ? "text-[#1D4ED8] underline font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
                {i < arr.length - 1 && <span className="text-slate-300">|</span>}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
          {isLoadingTimeline ? (
            <div className="p-3 text-xs text-slate-500">Loading clinical stream...</div>
          ) : filteredTimeline.length === 0 ? (
            <div className="p-3 text-xs text-slate-500">
              No clinical entries recorded for this visit.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-slate-600 font-semibold text-[11px]">
                  <th className="py-1.5 px-3 w-[150px]">Time</th>
                  <th className="py-1.5 px-3 w-[180px]">Author</th>
                  <th className="py-1.5 px-3 w-[150px]">Type</th>
                  <th className="py-1.5 px-3">Content</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredTimeline.map((entry) => {
                  const content = parseEntryContent(entry.content);
                  const authorStaff = entry.author?.staffId || "DOC-2026-0001";
                  const authorRole = entry.author?.role || "DOCTOR";

                  return (
                    <tr key={entry.entryId} className="hover:bg-[#F9FAFB] align-top text-slate-800">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {formatDateTime(entry.recordedAt)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        {authorStaff} ({authorRole})
                      </td>
                      <td className="py-2.5 px-3">
                        <strong className="font-bold text-slate-900 text-xs uppercase">
                          {entry.type.replace(/_/g, " ")}
                        </strong>
                      </td>
                      <td className="py-2.5 px-3 leading-normal">
                        <ClinicalEntryContentRenderer type={entry.type} content={entry.content} />
                        {entry.type === "FLAG_FOR_DOCTOR" && flagResponses[entry.entryId]?.map((resp) => (
                          <div key={resp.entryId} className="border-l-2 border-[#1D4ED8] pl-2 text-slate-700 mt-1.5 text-xs">
                            <strong className="text-slate-900">Doctor Response: </strong>
                            {parseEntryContent(resp.content).response}
                          </div>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Simple Start New Visit Modal (Grounded 1px border, 3px radius, clean inputs) */}
      {isNewEncounterModalOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] max-w-md w-full p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <h3 className="font-bold text-sm text-slate-900">Start New Clinical Visit</h3>
              <button
                onClick={() => setIsNewEncounterModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEncounter} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Department / Ward</label>
                <input
                  type="text"
                  value={newEncounterDepartment}
                  onChange={(e) => setNewEncounterDepartment(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Reason for Encounter</label>
                <input
                  type="text"
                  value={newEncounterReason}
                  onChange={(e) => setNewEncounterReason(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  required
                />
              </div>

              {createEncounterError && (
                <div className="p-2 bg-red-50 border border-red-200 text-[#DC2626] text-xs">
                  {createEncounterError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setIsNewEncounterModalOpen(false)}
                  className="px-3 py-1.5 text-slate-700 hover:underline text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingEncounter}
                  className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3.5 py-1.5 rounded-[2px] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isCreatingEncounter ? "Creating..." : "Confirm & Start Visit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Doctor Response to Flag Modal */}
      {respondingToFlag && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] max-w-md w-full p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <h3 className="font-bold text-sm text-slate-900">Respond to Clinical Flag</h3>
              <button
                onClick={() => setRespondingToFlag(null)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitFlagResponse} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Attending Physician Response</label>
                <textarea
                  rows={3}
                  value={flagResponseText}
                  onChange={(e) => setFlagResponseText(e.target.value)}
                  placeholder="Enter medical orders or instructions for nurse..."
                  className="w-full border border-[#D1D5DB] rounded-[2px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  required
                />
              </div>

              {responseError && (
                <div className="p-2 bg-red-50 border border-red-200 text-[#DC2626] text-xs">
                  {responseError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setRespondingToFlag(null)}
                  className="px-3 py-1.5 text-slate-700 hover:underline text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingResponse}
                  className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3.5 py-1.5 rounded-[2px] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingResponse ? "Submitting..." : "Submit Doctor Response"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </EhrWorkstationShell>
  );
}

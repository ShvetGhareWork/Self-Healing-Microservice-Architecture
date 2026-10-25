"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { getUserProfile, UserProfile } from "@/lib/auth";
import { getPatientById, PatientDto } from "@/lib/api/patientApi";
import {
  getPatientEncounters,
  createEncounter,
  getEncounterTimeline,
  createClinicalEntry,
  EncounterDto,
  ClinicalEntryDto,
} from "@/lib/api/clinicalApi";
import ClinicalAppShell from "./ClinicalAppShell";
import PatientWorkspaceTabBar from "./PatientWorkspaceTabBar";
import InactivityLogout from "./InactivityLogout";
import { clinicalCache, cacheKeys } from "@/lib/api/cache";
import { PageResponse } from "@/lib/api/clinicalApi";
import { usePatientWorkspace } from "./PatientWorkspaceContext";

interface DischargeSummaryProps {
  patientId: string | number;
}

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "UNKNOWN";
  const formatted = bg
    .replace("_POSITIVE", "+")
    .replace("_NEGATIVE", "-")
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("POS", "+")
    .replace("NEG", "-");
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

function formatDateTime(isoString?: string | null): string {
  if (!isoString) return "N/A";
  try {
    return new Date(isoString).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isoString;
  }
}

function parseEntryContent(content: unknown): Record<string, unknown> {
  if (typeof content === "object" && content !== null) {
    return content as Record<string, unknown>;
  }
  if (typeof content === "string") {
    try {
      return JSON.parse(content);
    } catch {
      return { text: content };
    }
  }
  return {};
}

export default function DischargeSummary({ patientId }: DischargeSummaryProps) {
  const router = useRouter();
  const workspace = usePatientWorkspace();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const cachedPatient = clinicalCache.get<PatientDto>(cacheKeys.patient(patientId));
  const cachedEncounters = clinicalCache.get<PageResponse<EncounterDto>>(cacheKeys.encounters(patientId));
  const initialEncId = workspace?.selectedEncounterId || cachedEncounters?.items?.[0]?.encounterId || null;
  const cachedTimeline = initialEncId ? clinicalCache.get<PageResponse<ClinicalEntryDto>>(cacheKeys.timeline(initialEncId)) : undefined;

  // Patient & Encounters
  const [localPatient, setLocalPatient] = useState<PatientDto | null>(() => cachedPatient || null);
  const [localEncounters, setLocalEncounters] = useState<EncounterDto[]>(() => cachedEncounters?.items || []);
  const [localSelectedEncounterId, setLocalSelectedEncounterId] = useState<string | null>(() => initialEncId);
  const [timelineEntries, setTimelineEntries] = useState<ClinicalEntryDto[]>(() => cachedTimeline?.items || []);

  const selectedEncounterId = workspace ? workspace.selectedEncounterId : localSelectedEncounterId;
  const encounters = workspace ? workspace.encounters : localEncounters;
  const patient = workspace ? workspace.patient : localPatient;

  // Loading & Feedback
  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedPatient || !cachedEncounters);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form Fields
  const [dischargeDiagnosis, setDischargeDiagnosis] = useState<string>("");
  const [clinicalCourseSummary, setClinicalCourseSummary] = useState<string>("");
  const [proceduresPerformed, setProceduresPerformed] = useState<string>("");
  const [dischargeMedications, setDischargeMedications] = useState<string>("");
  const [patientInstructions, setPatientInstructions] = useState<string>("");
  const [warningSigns, setWarningSigns] = useState<string>("");
  const [followUpPlan, setFollowUpPlan] = useState<string>("");

  // Role Checks
  const isDoctor = useMemo(() => {
    return profile?.roles?.some((r) => ["DOCTOR", "ADMIN", "ADMINISTRATIVE"].includes(r)) || false;
  }, [profile]);

  const [isCreatingEncounter, setIsCreatingEncounter] = useState<boolean>(false);
  const handleCreateQuickEncounter = async () => {
    setIsCreatingEncounter(true);
    setErrorMessage(null);
    try {
      const newEnc = await createEncounter(patientId, {
        externalReferences: { reason: "Clinical Discharge Planning Encounter" },
      });
      setLocalEncounters((prev) => [newEnc, ...prev]);
      if (workspace) {
        workspace.setSelectedEncounterId(newEnc.encounterId);
      } else {
        setLocalSelectedEncounterId(newEnc.encounterId);
      }
      await loadEncounterHistory(newEnc.encounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const loadEncounterHistory = useCallback(async (encId: string, force = false) => {
    try {
      const timeline = await getEncounterTimeline(encId, 0, 50, force);
      setTimelineEntries(timeline.items || []);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    if (selectedEncounterId) {
      loadEncounterHistory(selectedEncounterId);
    }
  }, [selectedEncounterId, loadEncounterHistory]);

  const loadInitialData = useCallback(async (force = false) => {
    if (!clinicalCache.get(cacheKeys.patient(patientId)) || force) {
      setIsLoading(true);
    }
    setErrorMessage(null);
    try {
      const [p, encList] = await Promise.all([
        getPatientById(patientId, force),
        getPatientEncounters(patientId, 0, 50, force),
      ]);
      setLocalPatient(p);
      const items = encList.items || [];
      setLocalEncounters(items);

      if (items.length > 0) {
        const primaryEnc = items[0];
        if (!selectedEncounterId) {
          if (workspace) {
            workspace.setSelectedEncounterId(primaryEnc.encounterId);
          } else {
            setLocalSelectedEncounterId(primaryEnc.encounterId);
          }
        }
        await loadEncounterHistory(selectedEncounterId || primaryEnc.encounterId, force);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load discharge context";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId, selectedEncounterId, workspace, loadEncounterHistory]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleSelectEncounter = async (encId: string) => {
    if (workspace) {
      workspace.setSelectedEncounterId(encId);
    } else {
      setLocalSelectedEncounterId(encId);
    }
    await loadEncounterHistory(encId);
  };

  // Real Diagnoses
  const recordedDiagnoses = useMemo(() => {
    const list: Array<{ entryId: string; text: string; recordedAt: string }> = [];
    timelineEntries.forEach((entry) => {
      if (entry.type === "DIAGNOSIS") {
        const c = parseEntryContent(entry.content);
        if (c.diagnosis) {
          list.push({ entryId: entry.entryId, text: String(c.diagnosis), recordedAt: entry.recordedAt });
        }
      }
    });
    return list;
  }, [timelineEntries]);

  // Real Active Prescriptions
  const recordedPrescriptions = useMemo(() => {
    const list: Array<{ entryId: string; display: string; dose: string; route: string; frequency: string }> = [];
    timelineEntries.forEach((entry) => {
      if (entry.type === "PRESCRIPTION") {
        const c = parseEntryContent(entry.content);
        if (Array.isArray(c.items)) {
          c.items.forEach((item: Record<string, unknown>) => {
            if (item && item.medicationDisplay) {
              list.push({
                entryId: entry.entryId,
                display: String(item.medicationDisplay),
                dose: `${item.doseValue || ""} ${item.doseUnit || ""}`.trim(),
                route: String(item.route || "Oral"),
                frequency: String(item.frequency || "Daily"),
              });
            }
          });
        }
      }
    });
    return list;
  }, [timelineEntries]);

  // Real Procedures & Labs
  const recordedProcedures = useMemo(() => {
    const list: Array<{ entryId: string; item: string; type: string; recordedAt: string }> = [];
    timelineEntries.forEach((entry) => {
      if (entry.type === "PROCEDURE_ORDER" || entry.type === "LAB_ORDER" || entry.type === "IMAGING_ORDER") {
        const c = parseEntryContent(entry.content);
        if (c.requestedItem) {
          list.push({ entryId: entry.entryId, item: String(c.requestedItem), type: entry.type, recordedAt: entry.recordedAt });
        }
      }
    });
    return list;
  }, [timelineEntries]);

  // Existing discharge entries
  const dischargeEntries = useMemo(() => {
    return timelineEntries.filter((e) => e.type === "DISCHARGE");
  }, [timelineEntries]);

  const handleImportRealDiagnoses = () => {
    if (recordedDiagnoses.length > 0) {
      setDischargeDiagnosis(recordedDiagnoses.map((d) => d.text).join(", "));
    }
  };

  const handleImportRealMedications = () => {
    if (recordedPrescriptions.length > 0) {
      const medList = recordedPrescriptions
        .map((p) => `${p.display} ${p.dose} (${p.route}, ${p.frequency})`)
        .join("\n");
      setDischargeMedications((prev) => (prev ? `${prev}\n${medList}` : medList));
    }
  };

  // Submit Discharge Record
  const handleSubmitDischarge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("Please select a clinical visit first.");
      return;
    }

    if (!isDoctor) {
      setErrorMessage(
        "Role authorization restriction: Only authenticated DOCTOR users can create and sign clinical discharge records."
      );
      return;
    }

    if (!dischargeDiagnosis.trim()) {
      setErrorMessage("Primary Discharge Diagnosis is required.");
      return;
    }

    if (!clinicalCourseSummary.trim()) {
      setErrorMessage("Summary of Clinical Course is required.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const payloadContent: Record<string, unknown> = {
        dischargeDiagnosis: dischargeDiagnosis.trim(),
        clinicalCourseSummary: clinicalCourseSummary.trim(),
      };

      if (proceduresPerformed.trim()) {
        payloadContent.proceduresPerformed = proceduresPerformed.trim();
      }
      if (dischargeMedications.trim()) {
        payloadContent.dischargeMedications = dischargeMedications.trim();
      }
      if (patientInstructions.trim()) {
        payloadContent.patientInstructions = patientInstructions.trim();
      }
      if (warningSigns.trim()) {
        payloadContent.warningSigns = warningSigns.trim();
      }
      if (followUpPlan.trim()) {
        payloadContent.followUpPlan = followUpPlan.trim();
      }

      const newEntry = await createClinicalEntry(selectedEncounterId, {
        type: "DISCHARGE",
        content: payloadContent,
      });

      setSuccessMessage(
        `Clinical discharge documentation signed and attested to immutable record.`
      );

      // Reset Form
      setDischargeDiagnosis("");
      setClinicalCourseSummary("");
      setProceduresPerformed("");
      setDischargeMedications("");
      setPatientInstructions("");
      setWarningSigns("");
      setFollowUpPlan("");

      await loadEncounterHistory(selectedEncounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record clinical discharge entry";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  return (
    <div className="space-y-3 font-sans text-[13px] text-[#111827]">
      {/* Role Restriction Banner */}
        {!isDoctor && (
          <div className="p-2.5 bg-[#FFFBEB] border border-[#FCD34D] rounded-[3px] text-[#92400E] text-[12px]">
            <strong>Read-Only Mode:</strong> Discharge summaries, discharge diagnoses, and home instructions must be attested and signed by a licensed physician. You may review existing discharge records below.
          </div>
        )}

        {/* Success Feedback */}
        {successMessage && (
          <div className="p-2.5 bg-[#F0FDF4] border border-[#86EFAC] rounded-[3px] text-[#16A34A] text-[12px] flex items-center justify-between">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage(null)} className="text-[#16A34A] hover:underline font-semibold cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Error Feedback */}
        {errorMessage && (
          <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage(null)} className="text-[#DC2626] hover:underline font-semibold cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Discharge Form & Episode Summary Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Main Form (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
              <div className="border-b border-[#E5E7EB] pb-2 flex items-center justify-between">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#111827]">
                    Author Discharge Summary
                  </h2>
                  <p className="text-[12px] text-[#6B7280]">
                    Medical attestation to conclude the inpatient clinical episode.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#6B7280]">
                  Doctor Attestation
                </span>
              </div>

              <form onSubmit={handleSubmitDischarge} className="space-y-3 pt-1">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[12px] font-medium text-[#374151]">
                      Primary Discharge Diagnosis <span className="text-[#DC2626]">*</span>
                    </label>
                    {recordedDiagnoses.length > 0 && isDoctor && (
                      <button
                        type="button"
                        onClick={handleImportRealDiagnoses}
                        className="text-[11px] text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Import visit diagnoses
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Final confirmed primary discharge diagnosis..."
                    value={dischargeDiagnosis}
                    onChange={(e) => setDischargeDiagnosis(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    required
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Summary of Clinical Course <span className="text-[#DC2626]">*</span>
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Inpatient hospital course, response to therapeutics, resolution of symptoms..."
                    value={clinicalCourseSummary}
                    onChange={(e) => setClinicalCourseSummary(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    required
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Procedures & Significant Interventions Performed
                  </label>
                  <input
                    type="text"
                    placeholder="Diagnostic imaging, central lines, surgeries, bedside procedures..."
                    value={proceduresPerformed}
                    onChange={(e) => setProceduresPerformed(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[12px] font-medium text-[#374151]">
                      Discharge Medications & Regimen
                    </label>
                    {recordedPrescriptions.length > 0 && isDoctor && (
                      <button
                        type="button"
                        onClick={handleImportRealMedications}
                        className="text-[11px] text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Import active orders
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Medications to continue at home, doses, route, duration..."
                    value={dischargeMedications}
                    onChange={(e) => setDischargeMedications(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Patient Home Instructions & Diet
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Wound care, diet restrictions, activity limitations..."
                      value={patientInstructions}
                      onChange={(e) => setPatientInstructions(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Red Flags & Emergency Warning Signs
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Symptoms necessitating immediate return to the emergency department..."
                      value={warningSigns}
                      onChange={(e) => setWarningSigns(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Follow-Up Appointments & Referrals
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Outpatient clinic review in 7 days; cardiology in 2 weeks"
                    value={followUpPlan}
                    onChange={(e) => setFollowUpPlan(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>

                {isDoctor && (
                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
                    <button
                      type="submit"
                      disabled={isSubmitting || !selectedEncounterId}
                      className="px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-[13px] rounded-[3px] shadow-none transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmitting ? "Signing Discharge..." : "Attest & Authorize Discharge"}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Right Column: Inpatient Episode Context (1 col) */}
          <div className="space-y-3">
            {/* Episode Diagnoses */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 shadow-none space-y-2">
              <h3 className="font-semibold text-[13px] text-[#111827] border-b border-[#E5E7EB] pb-1.5">
                Episode Diagnoses ({recordedDiagnoses.length})
              </h3>
              {recordedDiagnoses.length === 0 ? (
                <p className="text-[12px] text-[#6B7280]">No diagnoses recorded in visit.</p>
              ) : (
                <div className="space-y-1.5 text-[12px]">
                  {recordedDiagnoses.map((d, idx) => (
                    <div key={`${d.entryId}-${idx}`} className="p-2 border border-[#E5E7EB] rounded-[3px]">
                      <div className="font-medium text-[#111827]">{d.text}</div>
                      <div className="font-mono text-[11px] text-[#6B7280] mt-0.5">{formatDateTime(d.recordedAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Prescriptions */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 shadow-none space-y-2">
              <h3 className="font-semibold text-[13px] text-[#111827] border-b border-[#E5E7EB] pb-1.5">
                Active Orders ({recordedPrescriptions.length})
              </h3>
              {recordedPrescriptions.length === 0 ? (
                <p className="text-[12px] text-[#6B7280]">No prescription orders in this visit.</p>
              ) : (
                <div className="space-y-1.5 text-[12px]">
                  {recordedPrescriptions.map((p, idx) => (
                    <div key={`${p.entryId}-${idx}`} className="p-2 border border-[#E5E7EB] rounded-[3px]">
                      <div className="font-medium text-[#111827]">{p.display} {p.dose}</div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">{p.route} • {p.frequency}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Procedures */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 shadow-none space-y-2">
              <h3 className="font-semibold text-[13px] text-[#111827] border-b border-[#E5E7EB] pb-1.5">
                Diagnostics / Procedures ({recordedProcedures.length})
              </h3>
              {recordedProcedures.length === 0 ? (
                <p className="text-[12px] text-[#6B7280]">No procedures recorded in this visit.</p>
              ) : (
                <div className="space-y-1.5 text-[12px]">
                  {recordedProcedures.map((proc, idx) => (
                    <div key={`${proc.entryId}-${idx}`} className="p-2 border border-[#E5E7EB] rounded-[3px]">
                      <div className="font-medium text-[#111827]">{proc.item}</div>
                      <div className="font-mono text-[11px] text-[#6B7280] mt-0.5">{formatDateTime(proc.recordedAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Existing Discharge Records Panel */}
        {dischargeEntries.length > 0 && (
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
            <div className="border-b border-[#E5E7EB] pb-2">
              <h3 className="font-semibold text-[14px] text-[#111827]">
                Attested Discharge Summaries on File ({dischargeEntries.length})
              </h3>
            </div>

            <div className="space-y-2">
              {dischargeEntries.map((entry) => {
                const c = parseEntryContent(entry.content);

                return (
                  <div key={entry.entryId} className="p-3 border border-[#E5E7EB] rounded-[3px] bg-white text-[13px] space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#111827]">
                          [DISCHARGE]
                        </span>
                        <span className="font-medium text-[#111827]">
                          Attested by Dr. {entry.author?.staffId || "Physician"}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-[#374151] space-y-1 pt-0.5">
                      {Boolean(c.dischargeDiagnosis) && <div><strong>Final Diagnosis:</strong> {String(c.dischargeDiagnosis)}</div>}
                      {Boolean(c.clinicalCourseSummary) && <div><strong>Course Summary:</strong> {String(c.clinicalCourseSummary)}</div>}
                      {Boolean(c.dischargeMedications) && <div><strong>Discharge Meds:</strong> {String(c.dischargeMedications)}</div>}
                      {Boolean(c.patientInstructions) && <div><strong>Instructions:</strong> {String(c.patientInstructions)}</div>}
                      {Boolean(c.followUpPlan) && <div><strong>Follow-up:</strong> {String(c.followUpPlan)}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
  );
}

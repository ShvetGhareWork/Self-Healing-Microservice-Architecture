"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { getUserProfile, UserProfile } from "@/lib/auth";
import { getPatientById, PatientDto } from "@/lib/api/patientApi";
import {
  getPatientEncounters,
  createEncounter,
  getEncounterTimeline,
  executeConsultationWorkflow,
  EncounterDto,
  ClinicalEntryDto,
  DoctorConsultationWorkflowPayload,
} from "@/lib/api/clinicalApi";
import ClinicalAppShell from "./ClinicalAppShell";
import PatientWorkspaceTabBar from "./PatientWorkspaceTabBar";
import InactivityLogout from "./InactivityLogout";
import { clinicalCache, cacheKeys } from "@/lib/api/cache";
import { PageResponse } from "@/lib/api/clinicalApi";
import { usePatientWorkspace } from "./PatientWorkspaceContext";
import {
  parseEntryContent,
  highlightClinicalTerms,
  ClinicalFormattedText,
  ClinicalSectionRow,
} from "./ClinicalTextFormatter";

interface DoctorAssessmentProps {
  patientId: string | number;
}

export default function DoctorAssessment({ patientId }: DoctorAssessmentProps) {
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
  const [existingEntries, setExistingEntries] = useState<ClinicalEntryDto[]>(() => cachedTimeline?.items || []);

  const selectedEncounterId = workspace ? workspace.selectedEncounterId : localSelectedEncounterId;
  const encounters = workspace ? workspace.encounters : localEncounters;
  const patient = workspace ? workspace.patient : localPatient;

  const setPatient = (p: PatientDto | null) => {
    setLocalPatient(p);
  };
  const setEncounters = (updater: EncounterDto[] | ((prev: EncounterDto[]) => EncounterDto[])) => {
    setLocalEncounters(updater);
  };
  const setSelectedEncounterId = (id: string | null) => {
    if (workspace) {
      workspace.setSelectedEncounterId(id);
    } else {
      setLocalSelectedEncounterId(id);
    }
  };

  // Loading States
  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedPatient || !cachedEncounters);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form Fields - Section 1: Consultation & History
  const [chiefComplaint, setChiefComplaint] = useState<string>("");
  const [historyOfPresentIllness, setHistoryOfPresentIllness] = useState<string>("");
  const [relevantHistory, setRelevantHistory] = useState<string>("");

  // Form Fields - Section 2: Physical Examination & Findings
  const [clinicalFindings, setClinicalFindings] = useState<string>("");
  const [examinationNotes, setExaminationNotes] = useState<string>("");

  // Form Fields - Section 3: Assessment & Primary Diagnosis
  const [diagnosis, setDiagnosis] = useState<string>("");
  const [clinicalReasoning, setClinicalReasoning] = useState<string>("");

  // Form Fields - Section 4: Differential Diagnoses
  const [differentialsInput, setDifferentialsInput] = useState<string>("");
  const [differentialReasoning, setDifferentialReasoning] = useState<string>("");

  // Form Fields - Section 5: Management & Treatment Plan
  const [treatmentPlan, setTreatmentPlan] = useState<string>("");
  const [planInstructions, setPlanInstructions] = useState<string>("");

  // Form Fields - Section 6: Follow-up & Disposition
  const [followUpInstructions, setFollowUpInstructions] = useState<string>("");
  const [followUpInterval, setFollowUpInterval] = useState<string>("Within 48 hours");
  const [precautions, setPrecautions] = useState<string>("");

  // Auth & Session
  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const isDoctor = useMemo(() => {
    return profile?.roles?.some((r) => ["DOCTOR", "ADMIN", "ADMINISTRATIVE"].includes(r)) || false;
  }, [profile]);

  const [isCreatingEncounter, setIsCreatingEncounter] = useState<boolean>(false);
  const handleCreateQuickEncounter = async () => {
    setIsCreatingEncounter(true);
    setErrorMessage(null);
    try {
      const newEnc = await createEncounter(patientId, {
        externalReferences: { reason: "Doctor Consultation Encounter" },
      });
      setEncounters((prev) => [newEnc, ...prev]);
      setSelectedEncounterId(newEnc.encounterId);
      const timeline = await getEncounterTimeline(newEnc.encounterId, 0, 50);
      setExistingEntries(timeline.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  // Load Patient & Encounter Data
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
      setPatient(p);
      const items = encList.items || [];
      setEncounters(items);

      if (items.length > 0) {
        const primaryEnc = items[0];
        setSelectedEncounterId(primaryEnc.encounterId);
        const timeline = await getEncounterTimeline(primaryEnc.encounterId, 0, 50, force);
        setExistingEntries(timeline.items || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical assessment context";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const loadTimelineForEncounter = useCallback(async (encId: string) => {
    try {
      const timeline = await getEncounterTimeline(encId, 0, 50);
      setExistingEntries(timeline.items || []);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    if (selectedEncounterId) {
      loadTimelineForEncounter(selectedEncounterId);
    }
  }, [selectedEncounterId, loadTimelineForEncounter]);

  // Handle Switch Encounter
  const handleSelectEncounter = async (encId: string) => {
    if (workspace) {
      workspace.setSelectedEncounterId(encId);
    } else {
      setLocalSelectedEncounterId(encId);
    }
    await loadTimelineForEncounter(encId);
  };

  // Submit Doctor Consultation Workflow
  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("No active clinical visit selected. Please start or select a visit first.");
      return;
    }
    if (!chiefComplaint.trim()) {
      setErrorMessage("Chief complaint is required for clinical attestation.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const differentialsArray = differentialsInput
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const payload: DoctorConsultationWorkflowPayload = {
      consultation: {
        chiefComplaint: chiefComplaint.trim(),
        historyOfPresentIllness: historyOfPresentIllness.trim() || undefined,
        relevantHistory: relevantHistory.trim() || undefined,
      },
      findings: clinicalFindings.trim() ? {
        clinicalFindings: clinicalFindings.trim(),
        examinationNotes: examinationNotes.trim() || undefined,
      } : undefined,
      diagnosis: diagnosis.trim() ? {
        diagnosis: diagnosis.trim(),
        clinicalReasoning: clinicalReasoning.trim() || undefined,
      } : undefined,
      differential: differentialsArray.length > 0 ? {
        diagnoses: differentialsArray,
        reasoning: differentialReasoning.trim() || undefined,
      } : undefined,
      treatmentPlan: treatmentPlan.trim() ? {
        plan: treatmentPlan.trim(),
        instructions: planInstructions.trim() || undefined,
      } : undefined,
      followUp: followUpInstructions.trim() || precautions.trim() ? {
        instructions: followUpInstructions.trim() || "Routine clinical follow-up",
        interval: followUpInterval || undefined,
        precautions: precautions.trim() || undefined,
      } : undefined,
    };

    try {
      await executeConsultationWorkflow(selectedEncounterId, payload);
      setSuccessMessage("Assessment attested and clinical entries signed to immutable record.");

      // Clear form
      setChiefComplaint("");
      setHistoryOfPresentIllness("");
      setRelevantHistory("");
      setClinicalFindings("");
      setExaminationNotes("");
      setDiagnosis("");
      setClinicalReasoning("");
      setDifferentialsInput("");
      setDifferentialReasoning("");
      setTreatmentPlan("");
      setPlanInstructions("");
      setFollowUpInstructions("");
      setPrecautions("");

      // Refresh timeline
      const updatedTimeline = await getEncounterTimeline(selectedEncounterId, 0, 50, true);
      setExistingEntries(updatedTimeline.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record consultation workflow";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatBloodGroup = (bg: string | undefined): string => {
    if (!bg) return "UNKNOWN";
    const formatted = bg.replace("_POSITIVE", "+").replace("_NEGATIVE", "-").replace("_POS", "+").replace("_NEG", "-").replace("_", " ");
    return formatted || "UNKNOWN";
  };

  const calculateAge = (dobString: string | undefined): string => {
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

  // Past assessment entries in this encounter
  const pastAssessmentEntries = useMemo(() => {
    return existingEntries.filter((e) =>
      ["CONSULTATION", "FINDINGS", "DIAGNOSIS", "DIFFERENTIAL", "TREATMENT_PLAN", "FOLLOW_UP"].includes(e.type)
    );
  }, [existingEntries]);

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  return (
    <div className="space-y-3 font-sans text-[13px] text-[#111827]">
      {/* Read-Only Doctor Warning */}
        {!isDoctor && (
          <div className="p-2.5 bg-[#FFFBEB] border border-[#FCD34D] rounded-[3px] text-[#92400E] text-[12px]">
            <strong>Read-Only Mode:</strong> Initial assessments and attested diagnoses must be authored by a licensed physician. You may review existing assessment records below, but the submission form is restricted.
          </div>
        )}

        {/* Success Banner */}
        {successMessage && (
          <div className="p-2.5 bg-[#F0FDF4] border border-[#86EFAC] rounded-[3px] text-[#16A34A] text-[12px] flex items-center justify-between">
            <span>{successMessage}</span>
            <button
              onClick={() => setSuccessMessage(null)}
              className="text-[#16A34A] hover:underline font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
            <span>{errorMessage}</span>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-[#DC2626] hover:underline font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Assessment Intake Form */}
        <form onSubmit={handleSubmitAssessment} className="space-y-3">
          {/* Section 1: Chief Complaint & History */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
            <h3 className="font-semibold text-[14px] text-[#111827] border-b border-[#E5E7EB] pb-2">
              1. Chief Complaint & History
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Chief Complaint <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Primary presentation reason or acute bedside complaint..."
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  required
                  className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  History of Present Illness (HPI)
                </label>
                <textarea
                  rows={3}
                  placeholder="Onset, chronology, character, relieving/exacerbating factors..."
                  value={historyOfPresentIllness}
                  onChange={(e) => setHistoryOfPresentIllness(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Relevant Past Medical / Surgical History
                </label>
                <textarea
                  rows={2}
                  placeholder="Prior conditions, surgical history, known hospitalizations..."
                  value={relevantHistory}
                  onChange={(e) => setRelevantHistory(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Physical Examination & Findings */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
            <h3 className="font-semibold text-[14px] text-[#111827] border-b border-[#E5E7EB] pb-2">
              2. Physical Examination & Findings
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Clinical Examination Findings
                </label>
                <textarea
                  rows={3}
                  placeholder="Cardiovascular, respiratory, abdominal, neurological findings..."
                  value={clinicalFindings}
                  onChange={(e) => setClinicalFindings(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Bedside Observations & Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="General appearance, acute distress, bedside monitor observations..."
                  value={examinationNotes}
                  onChange={(e) => setExaminationNotes(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Assessment, Diagnosis & Differentials */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
            <h3 className="font-semibold text-[14px] text-[#111827] border-b border-[#E5E7EB] pb-2">
              3. Assessment, Diagnosis & Differentials
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Primary Working Diagnosis
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acute Coronary Syndrome, Community-Acquired Pneumonia..."
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
                <label className="block text-[12px] font-medium text-[#374151] mt-2 mb-1">
                  Clinical Reasoning & Justification
                </label>
                <textarea
                  rows={2}
                  placeholder="Rationale supporting the working diagnosis..."
                  value={clinicalReasoning}
                  onChange={(e) => setClinicalReasoning(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Differential Diagnoses (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Pulmonary Embolism, Aortic Dissection, GERD"
                  value={differentialsInput}
                  onChange={(e) => setDifferentialsInput(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
                <label className="block text-[12px] font-medium text-[#374151] mt-2 mb-1">
                  Differential Rationale
                </label>
                <textarea
                  rows={2}
                  placeholder="Key features ruling in or ruling out differentials..."
                  value={differentialReasoning}
                  onChange={(e) => setDifferentialReasoning(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Treatment Plan & Follow-up */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
            <h3 className="font-semibold text-[14px] text-[#111827] border-b border-[#E5E7EB] pb-2">
              4. Treatment Plan & Follow-Up
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Immediate Management & Plan
                </label>
                <textarea
                  rows={3}
                  placeholder="Admission orders, IV fluids, telemetry, medication protocols..."
                  value={treatmentPlan}
                  onChange={(e) => setTreatmentPlan(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Nursing & Patient Care Instructions
                </label>
                <textarea
                  rows={3}
                  placeholder="Vitals monitoring frequency, positioning precautions, diet..."
                  value={planInstructions}
                  onChange={(e) => setPlanInstructions(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Follow-Up Instructions
                </label>
                <input
                  type="text"
                  placeholder="e.g. Repeat ECG post-heparin; cardiology review in morning"
                  value={followUpInstructions}
                  onChange={(e) => setFollowUpInstructions(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Follow-Up Interval
                </label>
                <input
                  type="text"
                  value={followUpInterval}
                  onChange={(e) => setFollowUpInterval(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>
            </div>
          </div>

          {/* Form Action Controls */}
          {isDoctor && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <span className="text-[12px] text-[#6B7280]">
                Attestation signs immutable entries under {profile?.fullName || profile?.staffId}
              </span>

              <button
                type="submit"
                disabled={isSubmitting || !selectedEncounterId}
                className="w-full sm:w-auto px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-[13px] rounded-[3px] shadow-none transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Signing Assessment..." : "Sign & Attest Clinical Assessment"}
              </button>
            </div>
          )}
        </form>

        {/* Existing Past Assessments */}
        {pastAssessmentEntries.length > 0 && (
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
            <h3 className="font-semibold text-[14px] text-[#111827] border-b border-[#E5E7EB] pb-2">
              Attested Assessment Entries in this Visit ({pastAssessmentEntries.length})
            </h3>

            <div className="space-y-2">
              {pastAssessmentEntries.map((entry) => {
                const content = parseEntryContent(entry.content);

                return (
                  <div
                    key={entry.entryId}
                    className="p-3 border border-[#E5E7EB] rounded-[3px] bg-white space-y-1.5 text-[13px]"
                  >
                    <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#111827]">
                          [{entry.type}]
                        </span>
                        <span className="font-medium text-[#111827]">
                          Dr. {entry.author?.staffId || "Clinician"}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-[#374151] pt-1 space-y-1">
                      {Boolean(content.chiefComplaint) && (
                        <ClinicalSectionRow label="Chief Complaint" badgeColor="teal">
                          <ClinicalFormattedText text={String(content.chiefComplaint)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.historyOfPresentIllness) && (
                        <ClinicalSectionRow label="HPI" badgeColor="slate">
                          <ClinicalFormattedText text={String(content.historyOfPresentIllness)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.relevantHistory) && (
                        <ClinicalSectionRow label="History" badgeColor="slate">
                          <ClinicalFormattedText text={String(content.relevantHistory)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.clinicalFindings) && (
                        <ClinicalSectionRow label="Findings" badgeColor="teal">
                          <ClinicalFormattedText text={String(content.clinicalFindings)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.examinationNotes) && (
                        <ClinicalSectionRow label="Exam Notes" badgeColor="teal">
                          <ClinicalFormattedText text={String(content.examinationNotes)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.diagnosis) && (
                        <ClinicalSectionRow label="Diagnosis" badgeColor="teal">
                          <div className="font-semibold text-[#111827]">
                            {highlightClinicalTerms(String(content.diagnosis))}
                          </div>
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.clinicalReasoning) && (
                        <ClinicalSectionRow label="Reasoning" badgeColor="slate">
                          <ClinicalFormattedText text={String(content.clinicalReasoning)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.diagnoses) && (
                        <ClinicalSectionRow label="Differential" badgeColor="amber">
                          {Array.isArray(content.diagnoses) ? (
                            <ul className="list-disc pl-4 space-y-0.5">
                              {content.diagnoses.map((diag: any, idx: number) => (
                                <li key={idx}>{highlightClinicalTerms(String(diag))}</li>
                              ))}
                            </ul>
                          ) : (
                            <ClinicalFormattedText text={String(content.diagnoses)} ordered />
                          )}
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.reasoning && !content.clinicalReasoning) && (
                        <ClinicalSectionRow label="Differential Reasoning" badgeColor="slate">
                          <ClinicalFormattedText text={String(content.reasoning)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.plan) && (
                        <ClinicalSectionRow label="Management Plan" badgeColor="emerald">
                          <ClinicalFormattedText text={String(content.plan)} ordered />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.instructions) && (
                        <ClinicalSectionRow label="Instructions" badgeColor="emerald">
                          <ClinicalFormattedText text={String(content.instructions)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.interval) && (
                        <ClinicalSectionRow label="Re-Evaluation Interval" badgeColor="slate">
                          <ClinicalFormattedText text={String(content.interval)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.precautions) && (
                        <ClinicalSectionRow label="Precautions" badgeColor="amber">
                          <ClinicalFormattedText text={String(content.precautions)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.note && !content.chiefComplaint && !content.diagnosis && !content.plan && !content.clinicalFindings) && (
                        <ClinicalFormattedText text={String(content.note)} />
                      )}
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

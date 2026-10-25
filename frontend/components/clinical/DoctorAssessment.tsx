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
import PatientBannerStrip from "./PatientBannerStrip";
import InactivityLogout from "./InactivityLogout";
import NoActiveEncounterBanner from "./NoActiveEncounterBanner";
import ThemedSelect from "@/components/ui/ThemedSelect";
import {
  Calendar,
  Clock,
  Droplet,
  ShieldCheck,
  AlertCircle,
  PlusCircle,
  CheckCircle2,
  ClipboardList,
  AlertTriangle,
  Send,
  RefreshCw,
  Layers,
  Lock,
  UserCheck,
  FileText,
  Activity,
  History,
  Info,
  Check,
  Stethoscope
} from "lucide-react";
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
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Patient & Encounters
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const [existingEntries, setExistingEntries] = useState<ClinicalEntryDto[]>([]);

  // Loading States
  const [isLoading, setIsLoading] = useState<boolean>(true);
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
  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [p, encList] = await Promise.all([
        getPatientById(patientId),
        getPatientEncounters(patientId, 0, 50),
      ]);
      setPatient(p);
      const items = encList.items || [];
      setEncounters(items);

      if (items.length > 0) {
        const activeEncId = items[0].encounterId;
        setSelectedEncounterId(activeEncId);
        const timeline = await getEncounterTimeline(activeEncId, 0, 50);
        setExistingEntries(timeline.items || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical data";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleSelectEncounter = async (encId: string) => {
    setSelectedEncounterId(encId);
    try {
      const timeline = await getEncounterTimeline(encId, 0, 50);
      setExistingEntries(timeline.items || []);
    } catch {
      // non-fatal
    }
  };

  // Submit Assessment Workflow
  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("No active clinical visit selected. Please select or create a visit first.");
      return;
    }
    if (!isDoctor) {
      setErrorMessage("Role restriction: Only doctors can sign and attest an initial clinical assessment.");
      return;
    }
    if (!chiefComplaint.trim()) {
      setErrorMessage("Chief complaint is required for clinical assessment.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const payload: DoctorConsultationWorkflowPayload = {
      consultation: {
        chiefComplaint: chiefComplaint.trim(),
        historyOfPresentIllness: historyOfPresentIllness.trim() || undefined,
        relevantHistory: relevantHistory.trim() || undefined,
      },
    };

    if (clinicalFindings.trim()) {
      payload.findings = {
        clinicalFindings: clinicalFindings.trim(),
        examinationNotes: examinationNotes.trim() || undefined,
      };
    }

    if (diagnosis.trim()) {
      payload.diagnosis = {
        diagnosis: diagnosis.trim(),
        clinicalReasoning: clinicalReasoning.trim() || undefined,
      };
    }

    const diffList = differentialsInput
      .split(",")
      .map((d) => d.trim())
      .filter((d) => d.length > 0);

    if (diffList.length > 0) {
      payload.differential = {
        diagnoses: diffList,
        reasoning: differentialReasoning.trim() || undefined,
      };
    }

    if (treatmentPlan.trim()) {
      payload.treatmentPlan = {
        plan: treatmentPlan.trim(),
        instructions: planInstructions.trim() || undefined,
      };
    }

    if (followUpInstructions.trim()) {
      payload.followUp = {
        instructions: followUpInstructions.trim(),
        interval: followUpInterval.trim() || undefined,
        precautions: precautions.trim() || undefined,
      };
    }

    try {
      const result = await executeConsultationWorkflow(selectedEncounterId, payload);
      setSuccessMessage(
        `Initial assessment successfully signed and recorded (${result.entries.length} atomic clinical entries generated).`
      );

      // Reset form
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
      const updatedTimeline = await getEncounterTimeline(selectedEncounterId, 0, 50);
      setExistingEntries(updatedTimeline.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record consultation workflow";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatBloodGroup = (bg: string | undefined): string => {
    if (!bg) return "Unknown";
    return bg.replace("_POSITIVE", "+").replace("_NEGATIVE", "-").replace("_", " ");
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
    <ClinicalAppShell activeNav="directory" title="Clinical Assessment">
      <div className="w-full space-y-3 font-sans text-slate-900">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="assessment"
          patientName={patientDisplayName}
          mrn={patient ? (patient.patientId || `#${patient.id}`) : undefined}
        />

        {/* Compact Patient Banner Strip */}
        <PatientBannerStrip patient={patient} patientId={patientId} />

        {/* Active Visit Selector Strip */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] px-3.5 py-2 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Active Bedside Visit:</span>
            {encounters.length > 0 ? (
              <ThemedSelect
                value={selectedEncounterId || ""}
                onChange={(val) => handleSelectEncounter(val)}
                options={encounters.map((enc, idx) => ({
                  value: enc.encounterId,
                  label: `Visit #${idx + 1} (${formatDateTime(enc.createdAt)})`,
                }))}
                className="min-w-[220px]"
              />
            ) : (
              <span className="text-slate-500 font-medium">No active visit</span>
            )}
          </div>

          {encounters.length === 0 && (
            <button
              type="button"
              onClick={handleCreateQuickEncounter}
              disabled={isCreatingEncounter}
              className="px-3 py-1 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold rounded-[3px] text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{isCreatingEncounter ? "Starting..." : "+ Start Bedside Visit"}</span>
            </button>
          )}
        </div>

        {/* Zero Encounter Quick-Start Banner */}
        {encounters.length === 0 && !isLoading && (
          <NoActiveEncounterBanner
            onStartVisit={handleCreateQuickEncounter}
            isCreating={isCreatingEncounter}
            sectionName="initial clinical assessment and primary diagnoses"
          />
        )}

        {/* Role Access Banner */}
        {!isDoctor && (
          <div className="p-3 rounded-[3px] bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-800">Read-Only Mode — Doctor Role Required</div>
              <div className="mt-0.5 text-amber-700">
                You are currently signed in with nurse / clinical staff credentials. In accordance with clinical governance, initial assessments and attested diagnoses must be authored and signed by a licensed doctor. You may review existing assessment records below, but the submission form is restricted.
              </div>
            </div>
          </div>
        )}

        {/* Success Confirmation Banner */}
        {successMessage && (
          <div className="p-3 rounded-[3px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="font-semibold">{successMessage}</div>
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-700 hover:text-emerald-900 font-bold">✕</button>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div className="p-3 rounded-[3px] bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <div className="font-semibold">{errorMessage}</div>
            </div>
            <button onClick={() => setErrorMessage(null)} className="text-rose-700 hover:text-rose-900 font-bold">✕</button>
          </div>
        )}

        {/* Assessment Intake Form */}
        <form onSubmit={handleSubmitAssessment} className="space-y-3">
          {/* Section 1: Chief Complaint & History */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-3">
            <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-1.5 border-b border-slate-100 flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>1. Chief Complaint & History</span>
            </h3>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Chief Complaint <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Primary reason for presentation or acute bedside evaluation..."
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  required
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  History of Present Illness (HPI)
                </label>
                <textarea
                  rows={2}
                  placeholder="Chronology, onset, character, exacerbating/relieving factors..."
                  value={historyOfPresentIllness}
                  onChange={(e) => setHistoryOfPresentIllness(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Relevant Past Medical / Surgical History
                </label>
                <textarea
                  rows={2}
                  placeholder="Chronic conditions, prior hospitalizations, surgical history..."
                  value={relevantHistory}
                  onChange={(e) => setRelevantHistory(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Physical Examination & Findings */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-3">
            <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-1.5 border-b border-slate-100 flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>2. Physical Examination & Findings</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Clinical Examination Findings
                </label>
                <textarea
                  rows={3}
                  placeholder="Cardiovascular, respiratory, abdominal, neurological findings..."
                  value={clinicalFindings}
                  onChange={(e) => setClinicalFindings(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Examination Notes & Bedside Observations
                </label>
                <textarea
                  rows={3}
                  placeholder="General appearance, acute distress, bedside monitor observations..."
                  value={examinationNotes}
                  onChange={(e) => setExaminationNotes(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Assessment, Diagnosis & Differentials */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-3">
            <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-1.5 border-b border-slate-100 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>3. Assessment, Diagnosis & Differentials</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Working Diagnosis
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acute Coronary Syndrome, Community-Acquired Pneumonia..."
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
                <label className="block text-xs font-semibold text-slate-700 mt-2 mb-1">
                  Clinical Reasoning & Justification
                </label>
                <textarea
                  rows={2}
                  placeholder="Rationale supporting the working diagnosis..."
                  value={clinicalReasoning}
                  onChange={(e) => setClinicalReasoning(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Differential Diagnoses (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Pulmonary Embolism, Aortic Dissection, GERD"
                  value={differentialsInput}
                  onChange={(e) => setDifferentialsInput(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
                <label className="block text-xs font-semibold text-slate-700 mt-2 mb-1">
                  Differential Consideration Reasoning
                </label>
                <textarea
                  rows={2}
                  placeholder="Key features ruling in or ruling out differentials..."
                  value={differentialReasoning}
                  onChange={(e) => setDifferentialReasoning(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Treatment Plan & Follow-Up */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-3">
            <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-1.5 border-b border-slate-100 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>4. Treatment Plan & Follow-Up</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Immediate Management & Treatment Plan
                </label>
                <textarea
                  rows={2}
                  placeholder="Admission orders, IV fluids, oxygen therapy, telemetry monitoring..."
                  value={treatmentPlan}
                  onChange={(e) => setTreatmentPlan(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nursing & Patient Care Instructions
                </label>
                <textarea
                  rows={2}
                  placeholder="Specific nursing instructions, vitals frequency, position precautions..."
                  value={planInstructions}
                  onChange={(e) => setPlanInstructions(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Follow-Up Instructions
                </label>
                <input
                  type="text"
                  placeholder="e.g. Repeat ECG post-heparin; cardiology review in morning"
                  value={followUpInstructions}
                  onChange={(e) => setFollowUpInstructions(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Follow-Up Interval
                </label>
                <input
                  type="text"
                  value={followUpInterval}
                  onChange={(e) => setFollowUpInterval(e.target.value)}
                  disabled={!isDoctor || isSubmitting}
                  className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Form Action Controls */}
          {isDoctor && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Signing persists immutable clinical entries under Dr. {profile?.fullName || profile?.staffId}</span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !selectedEncounterId}
                className="px-4 py-2 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-xs rounded-[3px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                    <span>Signing Assessment...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Attest & Sign Clinical Assessment</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>

        {/* Existing Past Assessments Timeline */}
        {pastAssessmentEntries.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <History className="w-4 h-4 text-[#006a61]" />
              <h3 className="font-bold text-sm text-[#0b1c30]">
                Attested Assessment Entries in this Visit ({pastAssessmentEntries.length})
              </h3>
            </div>

            <div className="space-y-3">
              {pastAssessmentEntries.map((entry) => {
                const content = parseEntryContent(entry.content);

                return (
                  <div
                    key={entry.entryId}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#eff4ff] text-[#006a61] border border-[#006a61]/20">
                          {entry.type}
                        </span>
                        <span className="font-bold text-slate-800">
                          Dr. {entry.author?.staffId}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-slate-700 leading-relaxed pt-1 space-y-2.5">
                      {/* CONSULTATION */}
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

                      {/* FINDINGS */}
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

                      {/* DIAGNOSIS */}
                      {Boolean(content.diagnosis) && (
                        <ClinicalSectionRow label="Diagnosis" badgeColor="teal">
                          <div className="font-bold text-[#006a61] text-xs">
                            {highlightClinicalTerms(String(content.diagnosis))}
                          </div>
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.clinicalReasoning) && (
                        <ClinicalSectionRow label="Reasoning" badgeColor="slate">
                          <ClinicalFormattedText text={String(content.clinicalReasoning)} />
                        </ClinicalSectionRow>
                      )}

                      {/* DIFFERENTIAL */}
                      {Boolean(content.diagnoses) && (
                        <ClinicalSectionRow label="Differential" badgeColor="amber">
                          {Array.isArray(content.diagnoses) ? (
                            <ul className="space-y-1">
                              {content.diagnoses.map((diag: any, idx: number) => (
                                <li key={idx} className="flex items-start gap-2 text-xs text-amber-950">
                                  <span className="w-4 h-4 rounded bg-white border border-amber-300 text-amber-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                                    {idx + 1}
                                  </span>
                                  <span className="flex-1">{highlightClinicalTerms(String(diag))}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <ClinicalFormattedText text={String(content.diagnoses)} ordered />
                          )}
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.reasoning) && (
                        <ClinicalSectionRow label="Rationale" badgeColor="slate">
                          <ClinicalFormattedText text={String(content.reasoning)} />
                        </ClinicalSectionRow>
                      )}

                      {/* TREATMENT_PLAN */}
                      {Boolean(content.plan) && (
                        <ClinicalSectionRow label="Management Plan" badgeColor="emerald">
                          <ClinicalFormattedText text={String(content.plan)} ordered />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.instructions && entry.type === "TREATMENT_PLAN") && (
                        <ClinicalSectionRow label="Instructions" badgeColor="emerald">
                          <ClinicalFormattedText text={String(content.instructions)} />
                        </ClinicalSectionRow>
                      )}

                      {/* FOLLOW_UP */}
                      {Boolean(content.instructions && entry.type === "FOLLOW_UP") && (
                        <ClinicalSectionRow label="Follow-Up" badgeColor="sky">
                          <ClinicalFormattedText text={String(content.instructions)} />
                        </ClinicalSectionRow>
                      )}
                      {Boolean(content.interval) && (
                        <div className="text-[11px] text-slate-600 flex items-center gap-1.5 pl-1">
                          <span className="font-semibold text-slate-500">Interval:</span>
                          <span className="font-bold text-sky-950">{String(content.interval)}</span>
                        </div>
                      )}
                      {Boolean(content.precautions) && (
                        <div className="bg-amber-50/80 p-2.5 rounded-lg border border-amber-200 text-xs text-amber-900 mt-1">
                          <span className="font-bold block mb-0.5 text-amber-950">Precautions:</span>
                          <ClinicalFormattedText text={String(content.precautions)} />
                        </div>
                      )}
                      {Boolean(content.followUpDate) && (
                        <div className="text-[11px] text-slate-600 flex items-center gap-1.5 pl-1">
                          <span className="font-semibold text-slate-500">Date:</span>
                          <span className="font-bold text-slate-800">{String(content.followUpDate)}</span>
                        </div>
                      )}

                      {/* Generic fallback note */}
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
    </ClinicalAppShell>
  );
}
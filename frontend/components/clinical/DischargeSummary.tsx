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
  RefreshCw,
  FileText,
  Activity,
  Pill,
  Lock,
  UserCheck,
  FileCheck2,
  HeartPulse,
  Info,
  Sparkles,
  Check
} from "lucide-react";

interface DischargeSummaryProps {
  patientId: string | number;
}

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "Unknown";
  return bg
    .replace("_POS", "+")
    .replace("_NEG", "-")
    .replace("POS", "+")
    .replace("NEG", "-");
}

function formatDateTime(isoString?: string | null): string {
  if (!isoString) return "N/A";
  try {
    return new Date(isoString).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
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
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Patient & Encounters
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const [timelineEntries, setTimelineEntries] = useState<ClinicalEntryDto[]>([]);

  // Loading & Feedback
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form Fields - Supported Backend DISCHARGE Contract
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
      setEncounters((prev) => [newEnc, ...prev]);
      setSelectedEncounterId(newEnc.encounterId);
      await loadEncounterHistory(newEnc.encounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  // Auth Initialization
  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  // Load Patient & Encounters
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
        await loadEncounterHistory(activeEncId);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical data";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  const loadEncounterHistory = async (encId: string) => {
    try {
      const timeline = await getEncounterTimeline(encId, 0, 100);
      setTimelineEntries(timeline.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load encounter timeline";
      setErrorMessage(msg);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleSelectEncounter = async (encId: string) => {
    setSelectedEncounterId(encId);
    setErrorMessage(null);
    setSuccessMessage(null);
    await loadEncounterHistory(encId);
  };

  // Extract Real Encounter History Data for Clinical Context
  const recordedDiagnoses = useMemo(() => {
    return timelineEntries
      .filter((e) => ["DIAGNOSIS", "CONSULTATION", "SOAP_NOTE"].includes(e.type))
      .map((e) => {
        const c = parseEntryContent(e.content);
        const text = c.diagnosis || c.assessment || c.chiefComplaint;
        return {
          entryId: e.entryId,
          type: e.type,
          text: text ? String(text) : null,
          recordedAt: e.recordedAt,
          author: e.author,
        };
      })
      .filter((d) => Boolean(d.text));
  }, [timelineEntries]);

  const recordedPrescriptions = useMemo(() => {
    return timelineEntries
      .filter((e) => e.type === "PRESCRIPTION")
      .map((e) => {
        const c = parseEntryContent(e.content);
        return {
          entryId: e.entryId,
          display: c.medicationDisplay ? String(c.medicationDisplay) : "Prescription Order",
          dose: c.doseValue ? `${c.doseValue} ${c.doseUnit || ""}` : "",
          route: c.route ? String(c.route) : "",
          frequency: c.frequency ? String(c.frequency) : "",
          duration: c.duration ? String(c.duration) : "",
          recordedAt: e.recordedAt,
        };
      });
  }, [timelineEntries]);

  const recordedProcedures = useMemo(() => {
    return timelineEntries
      .filter((e) => ["PROCEDURE_ORDER", "LAB_ORDER", "IMAGING_ORDER"].includes(e.type))
      .map((e) => {
        const c = parseEntryContent(e.content);
        return {
          entryId: e.entryId,
          type: e.type,
          item: c.requestedItem ? String(c.requestedItem) : e.type.replace(/_/g, " "),
          priority: c.priority ? String(c.priority) : "ROUTINE",
          recordedAt: e.recordedAt,
        };
      });
  }, [timelineEntries]);

  // Existing DISCHARGE Entries in this Encounter
  const dischargeEntries = useMemo(() => {
    return timelineEntries.filter((e) => e.type === "DISCHARGE");
  }, [timelineEntries]);

  // Pre-fill helper from real encounter data (no invented data)
  const handleImportRealDiagnoses = () => {
    if (recordedDiagnoses.length > 0) {
      const uniqueDiagnoses = Array.from(new Set(recordedDiagnoses.map((d) => d.text))).join("; ");
      setDischargeDiagnosis((prev) => (prev ? `${prev}; ${uniqueDiagnoses}` : uniqueDiagnoses));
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

  // Submit Doctor Discharge Record
  const handleSubmitDischarge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("Please select a clinical encounter first.");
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
      setErrorMessage("Summary of the Clinical Course is required.");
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
        `Clinical Discharge Documentation successfully signed and attested (Entry #${newEntry.entryId.slice(0, 8)}).`
      );

      // Reset Form
      setDischargeDiagnosis("");
      setClinicalCourseSummary("");
      setProceduresPerformed("");
      setDischargeMedications("");
      setPatientInstructions("");
      setWarningSigns("");
      setFollowUpPlan("");

      await loadEncounterHistory(selectedEncounterId);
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
    <ClinicalAppShell activeNav="directory" title="Discharge Documentation">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="discharge"
          patientName={patientDisplayName}
          mrn={patient ? (patient.patientId || `#${patient.id}`) : undefined}
        />

        <div className="space-y-6">
          {/* Patient Header Card */}
          {patient && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/80 text-teal-700 font-bold text-lg flex items-center justify-center shadow-2xs shrink-0">
                  {(patient.firstName?.[0] || patient.name?.[0] || "P").toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-lg text-slate-900">
                      {patientDisplayName}
                    </h2>
                    <span className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/60">
                      MRN: {patient.patientId || `#${patient.id}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5 flex-wrap">
                    <span className="capitalize">{patient.gender || "Unspecified"}</span>
                    <span>•</span>
                    <span>DOB: {patient.birthDate || "N/A"}</span>
                    <span>•</span>
                    <span className="text-rose-600 font-semibold">Blood: {formatBloodGroup(patient.bloodGroup)}</span>
                  </div>
              </div>
            </div>

            {/* Encounter Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Active Encounter:</span>
              {encounters.length > 0 ? (
                <select
                  value={selectedEncounterId || ""}
                  onChange={(e) => handleSelectEncounter(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-[#006a61] font-bold focus:outline-none focus:border-[#006a61]"
                >
                  {encounters.map((enc, idx) => (
                    <option key={enc.encounterId} value={enc.encounterId}>
                      Encounter #{idx + 1} ({formatDateTime(enc.createdAt)})
                    </option>
                  ))}
                </select>
              ) : (
                <button
                  type="button"
                  onClick={handleCreateQuickEncounter}
                  disabled={isCreatingEncounter}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006a61] hover:bg-[#00524b] text-white text-xs font-semibold rounded-lg transition-colors shadow-xs disabled:opacity-50"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  {isCreatingEncounter ? "Starting..." : "+ Start Bedside Encounter"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Role Restriction Banner */}
        {!isDoctor && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-800">Read-Only Mode — Doctor Role Required</div>
              <div className="mt-0.5 text-amber-700 leading-relaxed">
                You are currently signed in with nurse / clinical staff credentials. In accordance with clinical governance, discharge documentation, discharge diagnoses, and home instructions must be attested and signed by a licensed doctor. You may review existing discharge records below.
              </div>
            </div>
          </div>
        )}

        {/* Success Feedback */}
        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-emerald-800">Discharge Record Attested</div>
                <div className="mt-0.5">{successMessage}</div>
              </div>
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-700 hover:text-emerald-900 font-bold">✕</button>
          </div>
        )}

        {/* Error Feedback */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-rose-800">Action Required</div>
                <div className="mt-0.5">{errorMessage}</div>
              </div>
            </div>
            <button onClick={() => setErrorMessage(null)} className="text-rose-700 hover:text-rose-900 font-bold">✕</button>
          </div>
        )}

        {/* Discharge Form & Clinical Summary Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-[#0b1c30]">Author Discharge Summary</h3>
                  <p className="text-xs text-slate-500">Official medical attestation to conclude inpatient episode</p>
                </div>
                <span className="text-[11px] font-mono text-[#006a61] bg-[#eff4ff] px-2 py-0.5 rounded font-bold">
                  Doctor Attestation
                </span>
              </div>

              <form onSubmit={handleSubmitDischarge} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Primary Discharge Diagnosis <span className="text-rose-500">*</span>
                    </label>
                    {recordedDiagnoses.length > 0 && isDoctor && (
                      <button
                        type="button"
                        onClick={handleImportRealDiagnoses}
                        className="text-[11px] text-[#006a61] hover:underline font-semibold flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" /> Import encounter diagnoses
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
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Summary of Clinical Course <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Inpatient hospital course, response to therapeutics, resolution of symptoms..."
                    value={clinicalCourseSummary}
                    onChange={(e) => setClinicalCourseSummary(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Procedures & Significant Interventions Performed
                  </label>
                  <input
                    type="text"
                    placeholder="Diagnostic imaging, central lines, surgeries, bedside procedures..."
                    value={proceduresPerformed}
                    onChange={(e) => setProceduresPerformed(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Discharge Medications & Regimen
                    </label>
                    {recordedPrescriptions.length > 0 && isDoctor && (
                      <button
                        type="button"
                        onClick={handleImportRealMedications}
                        className="text-[11px] text-[#006a61] hover:underline font-semibold flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" /> Import active orders
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Medications to continue at home, doses, route, duration..."
                    value={dischargeMedications}
                    onChange={(e) => setDischargeMedications(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Patient Home Instructions & Diet
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Wound care, diet restrictions, activity limitations..."
                      value={patientInstructions}
                      onChange={(e) => setPatientInstructions(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Red Flags & Emergency Warning Signs
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Symptoms necessitating immediate return to the emergency department..."
                      value={warningSigns}
                      onChange={(e) => setWarningSigns(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Follow-Up Appointments & Referrals
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Outpatient clinic review in 7 days; cardiology in 2 weeks"
                    value={followUpPlan}
                    onChange={(e) => setFollowUpPlan(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>

                {isDoctor && (
                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                    <button
                      type="submit"
                      disabled={isSubmitting || !selectedEncounterId}
                      className="px-6 py-2.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50 flex items-center gap-2"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-white" />
                          <span>Signing Discharge...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Attest & Authorize Discharge</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Right Column: Inpatient Episode Context */}
          <div className="space-y-5">
            {/* Real Diagnoses Context */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <ClipboardList className="w-4 h-4 text-[#006a61]" />
                <h4 className="font-bold text-xs text-[#0b1c30]">Episode Diagnoses ({recordedDiagnoses.length})</h4>
              </div>
              {recordedDiagnoses.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No previous diagnoses recorded in encounter.</p>
              ) : (
                <div className="space-y-2">
                  {recordedDiagnoses.map((d) => (
                    <div key={d.entryId} className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <strong>{d.text}</strong>
                      <div className="text-[10px] text-slate-400 mt-0.5">{formatDateTime(d.recordedAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Real Active Medications */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <Pill className="w-4 h-4 text-purple-600" />
                <h4 className="font-bold text-xs text-[#0b1c30]">Active Orders ({recordedPrescriptions.length})</h4>
              </div>
              {recordedPrescriptions.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No prescription orders in this encounter.</p>
              ) : (
                <div className="space-y-2">
                  {recordedPrescriptions.map((p) => (
                    <div key={p.entryId} className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <strong>{p.display}</strong> {p.dose}
                      <div className="text-[10px] text-slate-400 mt-0.5">{p.route} • {p.frequency}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Real Procedures */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <Activity className="w-4 h-4 text-[#006a61]" />
                <h4 className="font-bold text-xs text-[#0b1c30]">Diagnostics / Procedures ({recordedProcedures.length})</h4>
              </div>
              {recordedProcedures.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No procedures recorded in this encounter.</p>
              ) : (
                <div className="space-y-2">
                  {recordedProcedures.map((proc) => (
                    <div key={proc.entryId} className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <strong>{proc.item}</strong>
                      <div className="text-[10px] text-slate-400 mt-0.5">{formatDateTime(proc.recordedAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Existing Discharge Records */}
        {dischargeEntries.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileCheck2 className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-sm text-[#0b1c30]">
                Attested Discharge Summaries on File ({dischargeEntries.length})
              </h3>
            </div>

            <div className="space-y-3">
              {dischargeEntries.map((entry) => {
                const c = parseEntryContent(entry.content);

                return (
                  <div key={entry.entryId} className="p-5 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs space-y-2">
                    <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          DISCHARGE
                        </span>
                        <span className="font-bold text-emerald-950">
                          Attested by Dr. {entry.author?.staffId}
                        </span>
                      </div>
                      <span className="text-[11px] text-emerald-800">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-slate-800 space-y-1.5 pt-1">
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
      </div>
    </ClinicalAppShell>
  );
}

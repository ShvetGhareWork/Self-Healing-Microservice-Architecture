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
  createCorrection,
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
  FileText,
  AlertTriangle,
  RefreshCw,
  GitBranch,
  Edit3,
  X,
  Info,
  Check,
  History,
  Activity
} from "lucide-react";

interface ProgressNotesProps {
  patientId: string | number;
}

export default function ProgressNotes({ patientId }: ProgressNotesProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Patient & Encounters
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const [notesEntries, setNotesEntries] = useState<ClinicalEntryDto[]>([]);

  // Loading States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // New SOAP Note Form State
  const [subjective, setSubjective] = useState<string>("");
  const [objective, setObjective] = useState<string>("");
  const [assessment, setAssessment] = useState<string>("");
  const [plan, setPlan] = useState<string>("");

  // Correction Modal State
  const [correctingEntry, setCorrectingEntry] = useState<ClinicalEntryDto | null>(null);
  const [correctionReason, setCorrectionReason] = useState<string>("");
  const [corrSubjective, setCorrSubjective] = useState<string>("");
  const [corrObjective, setCorrObjective] = useState<string>("");
  const [corrAssessment, setCorrAssessment] = useState<string>("");
  const [corrPlan, setCorrPlan] = useState<string>("");
  const [isSubmittingCorrection, setIsSubmittingCorrection] = useState<boolean>(false);
  const [correctionError, setCorrectionError] = useState<string | null>(null);

  // Auth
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
        externalReferences: { reason: "Clinical Progress & SOAP Notes Encounter" },
      });
      setEncounters((prev) => [newEnc, ...prev]);
      setSelectedEncounterId(newEnc.encounterId);
      await loadNotesForEncounter(newEnc.encounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  // Load Data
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
        await loadNotesForEncounter(activeEncId);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical data";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  const loadNotesForEncounter = async (encId: string) => {
    try {
      const timeline = await getEncounterTimeline(encId, 0, 100);
      const items = timeline.items || [];
      const notes = items.filter((e) =>
        ["SOAP_NOTE", "NURSING_NOTE", "CONSULTATION"].includes(e.type)
      );
      setNotesEntries(notes);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load encounter notes";
      setErrorMessage(msg);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleSelectEncounter = async (encId: string) => {
    setSelectedEncounterId(encId);
    await loadNotesForEncounter(encId);
  };

  // Submit New SOAP Note
  const handleSubmitSoapNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("No active clinical encounter selected.");
      return;
    }
    if (!isDoctor) {
      setErrorMessage("Role restriction: Only doctors can author and sign SOAP progress notes.");
      return;
    }
    if (!subjective.trim()) {
      setErrorMessage("Subjective observations are required to author a SOAP note.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const newEntry = await createClinicalEntry(selectedEncounterId, {
        type: "SOAP_NOTE",
        content: {
          subjective: subjective.trim(),
          objective: objective.trim() || undefined,
          assessment: assessment.trim() || undefined,
          plan: plan.trim() || undefined,
        },
      });

      setSuccessMessage(`SOAP Note successfully signed and appended to record (Entry #${newEntry.entryId.slice(0, 8)}).`);
      setSubjective("");
      setObjective("");
      setAssessment("");
      setPlan("");

      await loadNotesForEncounter(selectedEncounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save SOAP note";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Correction Modal
  const handleOpenCorrection = (note: ClinicalEntryDto) => {
    setCorrectingEntry(note);
    setCorrectionReason("");
    const content = typeof note.content === "object" && note.content !== null ? (note.content as Record<string, unknown>) : {};
    setCorrSubjective(String(content.subjective || ""));
    setCorrObjective(String(content.objective || ""));
    setCorrAssessment(String(content.assessment || ""));
    setCorrPlan(String(content.plan || ""));
    setCorrectionError(null);
  };

  // Submit Append-Only Correction
  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingEntry || !selectedEncounterId) return;

    if (!correctionReason.trim()) {
      setCorrectionError("A clinical reason for this correction is required.");
      return;
    }

    setIsSubmittingCorrection(true);
    setCorrectionError(null);

    const rootEntryId = correctingEntry.correctionRootEntryId || correctingEntry.entryId;
    const expectedHeadEntryId = correctingEntry.entryId;

    try {
      await createCorrection(rootEntryId, {
        expectedHeadEntryId: expectedHeadEntryId,
        correctionReason: correctionReason.trim(),
        content: {
          subjective: corrSubjective.trim(),
          objective: corrObjective.trim() || undefined,
          assessment: corrAssessment.trim() || undefined,
          plan: corrPlan.trim() || undefined,
        },
      });

      setCorrectingEntry(null);
      setSuccessMessage("Correction revision successfully appended to clinical record lineage.");
      await loadNotesForEncounter(selectedEncounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to append correction";
      setCorrectionError(msg);
    } finally {
      setIsSubmittingCorrection(false);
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

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  return (
    <ClinicalAppShell activeNav="directory" title="Clinical Progress Notes">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="notes"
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
                You are currently signed in with nurse / clinical staff credentials. In accordance with clinical governance, SOAP progress notes and attestation corrections must be authored and signed by a licensed doctor. You may review existing notes below.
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
                <div className="font-bold text-emerald-800">Progress Note Recorded</div>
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

        {/* Author New SOAP Note Card */}
        {isDoctor && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#0b1c30]">Author SOAP Progress Note</h3>
                <p className="text-xs text-slate-500">Document bedside follow-up, ward rounds, or clinical trajectory</p>
              </div>
              <span className="text-[11px] font-mono text-[#006a61] bg-[#eff4ff] px-2 py-0.5 rounded font-bold">
                Append-Only Immutable
              </span>
            </div>

            <form onSubmit={handleSubmitSoapNote} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* S: Subjective */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    <span className="w-5 h-5 rounded-md bg-[#eff4ff] text-[#006a61] flex items-center justify-center font-bold text-xs">S</span>
                    Subjective (Patient Symptoms & Remarks) <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Patient reports improvement in shortness of breath; denies chest pain..."
                    value={subjective}
                    onChange={(e) => setSubjective(e.target.value)}
                    disabled={isSubmitting}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#006a61] transition-all"
                  />
                </div>

                {/* O: Objective */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    <span className="w-5 h-5 rounded-md bg-[#eff4ff] text-[#006a61] flex items-center justify-center font-bold text-xs">O</span>
                    Objective (Vitals, Exam & Diagnostic Findings)
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Lungs clear bilaterally, heart sounds normal S1/S2, SpO2 98% on room air..."
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#006a61] transition-all"
                  />
                </div>

                {/* A: Assessment */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    <span className="w-5 h-5 rounded-md bg-[#eff4ff] text-[#006a61] flex items-center justify-center font-bold text-xs">A</span>
                    Assessment (Clinical Impression & Trajectory)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Resolving community-acquired pneumonia, stable on oral antibiotics..."
                    value={assessment}
                    onChange={(e) => setAssessment(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#006a61] transition-all"
                  />
                </div>

                {/* P: Plan */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    <span className="w-5 h-5 rounded-md bg-[#eff4ff] text-[#006a61] flex items-center justify-center font-bold text-xs">P</span>
                    Plan (Management & Next Steps)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Complete 5-day course of Augmentin; mobilize out of bed; anticipate discharge tomorrow..."
                    value={plan}
                    onChange={(e) => setPlan(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#006a61] transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedEncounterId || !subjective.trim()}
                  className="px-6 py-2.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50 flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>Signing SOAP Note...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Sign & Attest SOAP Note</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Existing Notes History Stream */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">
                Progress Notes on Record ({notesEntries.length})
              </h3>
              <p className="text-xs text-slate-500">Includes SOAP entries, consultation notes, and correction lineages</p>
            </div>
          </div>

          {notesEntries.length === 0 ? (
            <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
              <Activity className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold">No progress notes recorded for this encounter yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {notesEntries.map((note) => {
                const content = typeof note.content === "object" && note.content !== null ? (note.content as Record<string, unknown>) : {};
                const isCorrection = !!note.correctionRootEntryId;

                return (
                  <div
                    key={note.entryId}
                    className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-all text-xs space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#eff4ff] text-[#006a61] border border-[#006a61]/20">
                          {note.type}
                        </span>
                        {isCorrection && (
                          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            <GitBranch className="w-3 h-3" />
                            Correction Revision
                          </span>
                        )}
                        <span className="font-bold text-slate-800">
                          Author: {note.author?.staffId} ({note.author?.role})
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(note.recordedAt)}
                        </span>
                        {isDoctor && (
                          <button
                            onClick={() => handleOpenCorrection(note)}
                            className="flex items-center gap-1 text-[11px] font-semibold text-[#006a61] hover:underline"
                          >
                            <Edit3 className="w-3 h-3" />
                            Correct
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Correction Reason banner if present */}
                    {note.correctionReason && (
                      <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-amber-900 text-xs">
                        <strong>Reason for correction:</strong> {note.correctionReason}
                      </div>
                    )}

                    {/* SOAP Sections */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-700 leading-relaxed">
                      {Boolean(content.subjective) && (
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                          <strong className="text-[#006a61] block mb-1">Subjective (S):</strong>
                          <div>{String(content.subjective)}</div>
                        </div>
                      )}
                      {Boolean(content.objective) && (
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                          <strong className="text-[#006a61] block mb-1">Objective (O):</strong>
                          <div>{String(content.objective)}</div>
                        </div>
                      )}
                      {Boolean(content.assessment) && (
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                          <strong className="text-[#006a61] block mb-1">Assessment (A):</strong>
                          <div>{String(content.assessment)}</div>
                        </div>
                      )}
                      {Boolean(content.plan) && (
                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                          <strong className="text-[#006a61] block mb-1">Plan (P):</strong>
                          <div>{String(content.plan)}</div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Append-Only Correction */}
      {correctingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-[#0b1c30]">Append Correction to Note</h3>
                <p className="text-xs text-slate-500">Record an audited revision to preserve clinical integrity</p>
              </div>
              <button onClick={() => setCorrectingEntry(null)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {correctionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
                {correctionError}
              </div>
            )}

            <form onSubmit={handleSubmitCorrection} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Clinical Reason for Correction <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Corrected dosage typo, updated vital sign interpretation"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Revised Subjective
                </label>
                <textarea
                  rows={2}
                  value={corrSubjective}
                  onChange={(e) => setCorrSubjective(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Revised Objective
                </label>
                <textarea
                  rows={2}
                  value={corrObjective}
                  onChange={(e) => setCorrObjective(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Revised Assessment & Plan
                </label>
                <textarea
                  rows={2}
                  value={corrPlan}
                  onChange={(e) => setCorrPlan(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCorrectingEntry(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCorrection || !correctionReason.trim()}
                  className="px-5 py-2 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  {isSubmittingCorrection ? "Submitting..." : "Sign & Append Correction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </ClinicalAppShell>
  );
}

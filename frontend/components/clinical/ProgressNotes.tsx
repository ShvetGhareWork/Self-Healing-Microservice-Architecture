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
import PatientBannerStrip from "./PatientBannerStrip";
import InactivityLogout from "./InactivityLogout";
import NoActiveEncounterBanner from "./NoActiveEncounterBanner";
import ThemedSelect from "@/components/ui/ThemedSelect";
import { ClinicalEntryContentRenderer } from "./ClinicalTextFormatter";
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
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);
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
    setIsLoadingTimeline(true);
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
    } finally {
      setIsLoadingTimeline(false);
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
      setErrorMessage("No active clinical visit selected.");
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
      <div className="w-full space-y-3 font-sans text-slate-900">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="notes"
          patientName={patientDisplayName}
          mrn={patient ? (patient.patientId || `#${patient.id}`) : undefined}
        />

        {/* Patient Banner Strip */}
        {patient && (
          <PatientBannerStrip patient={patient} patientId={patientId} />
        )}

        {/* Active Clinical Visit Selector Strip */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] px-3.5 py-2 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Active Clinical Visit:</span>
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
              <button
                type="button"
                onClick={handleCreateQuickEncounter}
                disabled={isCreatingEncounter}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-semibold rounded-[3px] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                {isCreatingEncounter ? "Starting..." : "+ Start Clinical Visit"}
              </button>
            )}
          </div>

          <div className="text-[11px] text-slate-500 font-mono">
            Attending Clinician: Dr. {profile?.fullName || profile?.username || "Authenticated Physician"}
          </div>
        </div>

          {/* Zero Encounter Quick-Start Banner */}
          {encounters.length === 0 && !isLoading && (
            <NoActiveEncounterBanner
              onStartVisit={handleCreateQuickEncounter}
              isCreating={isCreatingEncounter}
              sectionName="SOAP progress notes or clinical evaluations"
            />
          )}

          {/* Role Restriction Banner */}
          {!isDoctor && (
            <div className="p-3 rounded-[3px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-amber-900">Read-Only Mode — Doctor Role Required</div>
                <div className="mt-0.5 text-amber-800 leading-relaxed">
                  In accordance with hospital clinical governance, SOAP progress notes and attestation corrections must be authored and signed by a licensed doctor. You may review existing notes below.
                </div>
              </div>
            </div>
          )}

          {/* Success Feedback */}
          {successMessage && (
            <div className="p-3 rounded-[3px] bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-emerald-900">Progress Note Recorded</div>
                  <div className="mt-0.5 text-emerald-800">{successMessage}</div>
                </div>
              </div>
              <button onClick={() => setSuccessMessage(null)} className="text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer">✕</button>
            </div>
          )}

          {/* Error Feedback */}
          {errorMessage && (
            <div className="p-3 rounded-[3px] bg-red-50 border border-red-300 text-red-900 text-xs flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-red-900">Action Required</div>
                  <div className="mt-0.5 text-red-800">{errorMessage}</div>
                </div>
              </div>
              <button onClick={() => setErrorMessage(null)} className="text-red-700 hover:text-red-900 font-bold cursor-pointer">✕</button>
            </div>
          )}

          {/* Author New SOAP Note Card */}
          {isDoctor && (
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 space-y-4">
              <div className="border-b border-[#E5E7EB] pb-2.5 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-sm text-slate-900">Author SOAP Progress Note</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Document bedside follow-up, ward rounds, or clinical trajectory</p>
                </div>
                <span className="text-[11px] font-mono text-[#1D4ED8] bg-[#F3F4F6] px-2 py-0.5 rounded-[2px] border border-[#D1D5DB] font-semibold">
                  Append-Only Immutable
                </span>
              </div>

              <form onSubmit={handleSubmitSoapNote} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* S: Subjective */}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      <span className="w-4 h-4 rounded-[2px] bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-[10px]">S</span>
                      Subjective (Patient Symptoms & Remarks) <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Patient reports improvement in symptoms; denies acute pain..."
                      value={subjective}
                      onChange={(e) => setSubjective(e.target.value)}
                      disabled={isSubmitting}
                      required
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  {/* O: Objective */}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      <span className="w-4 h-4 rounded-[2px] bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-[10px]">O</span>
                      Objective (Vitals, Physical Exam & Diagnostics)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Lungs clear bilaterally, heart sounds normal S1/S2, SpO2 98% on room air..."
                      value={objective}
                      onChange={(e) => setObjective(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  {/* A: Assessment */}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      <span className="w-4 h-4 rounded-[2px] bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-[10px]">A</span>
                      Assessment (Clinical Impression & Trajectory)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Resolving community-acquired pneumonia, stable on oral antibiotics..."
                      value={assessment}
                      onChange={(e) => setAssessment(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  {/* P: Plan */}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      <span className="w-4 h-4 rounded-[2px] bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-[10px]">P</span>
                      Plan (Management & Orders)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Complete 5-day antibiotic course; mobilize out of bed; anticipate discharge..."
                      value={plan}
                      onChange={(e) => setPlan(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2.5 border-t border-[#E5E7EB]">
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedEncounterId || !subjective.trim()}
                    className="px-3.5 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-none transition-colors"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                        <span>Signing SOAP Note...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Sign & Attest SOAP Note</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Existing Notes History Stream: Table-like list matching Overview */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Progress Notes on Record ({notesEntries.length})
              </h2>
            </div>

            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
              {isLoadingTimeline ? (
                <div className="p-3 text-xs text-slate-500">Loading progress notes...</div>
              ) : notesEntries.length === 0 ? (
                <div className="p-3 text-xs text-slate-500">
                  No progress notes recorded for this visit yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-slate-600 font-semibold text-[11px]">
                      <th className="py-1.5 px-3 w-[150px]">Time</th>
                      <th className="py-1.5 px-3 w-[180px]">Author</th>
                      <th className="py-1.5 px-3 w-[150px]">Type</th>
                      <th className="py-1.5 px-3">SOAP Note & Clinical Trajectory</th>
                      <th className="py-1.5 px-3 w-[100px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {notesEntries.map((note) => {
                      const authorStaff = note.author?.staffId || "DOC-2026-0001";
                      const authorRole = note.author?.role || "DOCTOR";
                      const isCorrection = !!note.correctionRootEntryId;

                      return (
                        <tr key={note.entryId} className="hover:bg-[#F9FAFB] align-top text-slate-800">
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {formatDateTime(note.recordedAt)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {authorStaff} ({authorRole})
                          </td>
                          <td className="py-2.5 px-3">
                            <strong className="font-bold text-slate-900 text-xs uppercase block">
                              {note.type.replace(/_/g, " ")}
                            </strong>
                            {isCorrection && (
                              <span className="inline-block mt-0.5 text-[10px] font-mono px-1 py-0.2 rounded-[2px] bg-amber-50 text-amber-800 border border-amber-300">
                                Revision
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 leading-normal">
                            {note.correctionReason && (
                              <div className="bg-amber-50 p-1.5 rounded-[2px] border border-amber-200 text-amber-900 text-xs mb-1.5 font-sans">
                                <strong>Correction Reason:</strong> {note.correctionReason}
                              </div>
                            )}
                            <ClinicalEntryContentRenderer type={note.type} content={note.content} />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {isDoctor && (
                              <button
                                onClick={() => handleOpenCorrection(note)}
                                className="text-xs text-[#1D4ED8] hover:underline font-normal cursor-pointer"
                              >
                                [Correct]
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>

        {/* Modal: Append-Only Correction */}
        {correctingEntry && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
            <div className="bg-white rounded-[3px] max-w-xl w-full p-5 border border-[#D1D5DB] space-y-4 shadow-none">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2.5">
                <div>
                  <h3 className="font-semibold text-sm text-slate-900">Append Correction to Note</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Record an audited revision to preserve clinical integrity</p>
                </div>
                <button onClick={() => setCorrectingEntry(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {correctionError && (
                <div className="p-2.5 bg-red-50 border border-red-300 rounded-[2px] text-red-800 text-xs">
                  {correctionError}
                </div>
              )}

              <form onSubmit={handleSubmitCorrection} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Clinical Reason for Correction <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Corrected dosage typo, updated vital sign interpretation"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    required
                    className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Revised Subjective
                  </label>
                  <textarea
                    rows={2}
                    value={corrSubjective}
                    onChange={(e) => setCorrSubjective(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Revised Objective
                  </label>
                  <textarea
                    rows={2}
                    value={corrObjective}
                    onChange={(e) => setCorrObjective(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Revised Assessment & Plan
                  </label>
                  <textarea
                    rows={2}
                    value={corrPlan}
                    onChange={(e) => setCorrPlan(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setCorrectingEntry(null)}
                    className="px-3 py-1.5 rounded-[3px] border border-[#D1D5DB] text-xs font-medium text-slate-700 hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingCorrection || !correctionReason.trim()}
                    className="px-4 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-none"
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

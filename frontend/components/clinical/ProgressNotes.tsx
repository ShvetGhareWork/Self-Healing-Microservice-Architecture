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
import { clinicalCache, cacheKeys } from "@/lib/api/cache";
import { PageResponse } from "@/lib/api/clinicalApi";
import { usePatientWorkspace } from "./PatientWorkspaceContext";

interface ProgressNotesProps {
  patientId: string | number;
}

export default function ProgressNotes({ patientId }: ProgressNotesProps) {
  const router = useRouter();
  const workspace = usePatientWorkspace();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const cachedPatient = clinicalCache.get<PatientDto>(cacheKeys.patient(patientId));
  const cachedEncounters = clinicalCache.get<PageResponse<EncounterDto>>(cacheKeys.encounters(patientId));
  const initialEncId = workspace?.selectedEncounterId || cachedEncounters?.items?.[0]?.encounterId || null;
  const cachedTimeline = initialEncId ? clinicalCache.get<PageResponse<ClinicalEntryDto>>(cacheKeys.timeline(initialEncId)) : undefined;
  const initialNotes = cachedTimeline?.items?.filter((e) =>
    ["SOAP_NOTE", "NURSING_NOTE", "CONSULTATION"].includes(e.type)
  ) || [];

  // Patient & Encounters
  const [localPatient, setLocalPatient] = useState<PatientDto | null>(() => cachedPatient || null);
  const [localEncounters, setLocalEncounters] = useState<EncounterDto[]>(() => cachedEncounters?.items || []);
  const [localSelectedEncounterId, setLocalSelectedEncounterId] = useState<string | null>(() => initialEncId);
  const [notesEntries, setNotesEntries] = useState<ClinicalEntryDto[]>(() => initialNotes);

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
      await loadNotesForEncounter(newEnc.encounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  // Load Data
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
        const activeEncId = selectedEncounterId || items[0].encounterId;
        if (workspace) {
          workspace.setSelectedEncounterId(activeEncId);
        } else {
          setLocalSelectedEncounterId(activeEncId);
        }
        await loadNotesForEncounter(activeEncId, force);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical data";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId, selectedEncounterId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load notes timeline
  const loadNotesForEncounter = useCallback(async (encId: string, force = false) => {
    try {
      const timeline = await getEncounterTimeline(encId, 0, 50, force);
      const notes = (timeline.items || []).filter((e) =>
        ["SOAP_NOTE", "NURSING_NOTE", "CONSULTATION"].includes(e.type)
      );
      setNotesEntries(notes);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    if (selectedEncounterId) {
      loadNotesForEncounter(selectedEncounterId);
    }
  }, [selectedEncounterId, loadNotesForEncounter]);

  // Switch encounter
  const handleSelectEncounter = async (encId: string) => {
    if (workspace) {
      workspace.setSelectedEncounterId(encId);
    } else {
      setLocalSelectedEncounterId(encId);
    }
    await loadNotesForEncounter(encId);
  };

  // Submit SOAP Note
  const handleSubmitSoapNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("No active clinical visit selected.");
      return;
    }
    if (!isDoctor) {
      setErrorMessage("Role restriction: SOAP progress notes must be authored by a licensed physician.");
      return;
    }
    if (!subjective.trim()) {
      setErrorMessage("Subjective (S) observations are required.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await createClinicalEntry(selectedEncounterId, {
        type: "SOAP_NOTE",
        content: {
          subjective: subjective.trim(),
          objective: objective.trim() || undefined,
          assessment: assessment.trim() || undefined,
          plan: plan.trim() || undefined,
        },
      });

      setSuccessMessage("SOAP progress note signed and permanently appended to record.");
      setSubjective("");
      setObjective("");
      setAssessment("");
      setPlan("");

      await loadNotesForEncounter(selectedEncounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record SOAP note";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open correction modal
  const handleOpenCorrection = (entry: ClinicalEntryDto) => {
    setCorrectingEntry(entry);
    setCorrectionReason("");
    const content = typeof entry.content === "object" && entry.content !== null ? (entry.content as Record<string, unknown>) : {};
    setCorrSubjective(String(content.subjective || ""));
    setCorrObjective(String(content.objective || ""));
    setCorrAssessment(String(content.assessment || ""));
    setCorrPlan(String(content.plan || ""));
    setCorrectionError(null);
  };

  // Submit correction
  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingEntry || !selectedEncounterId) return;
    if (!correctionReason.trim()) {
      setCorrectionError("A clinical reason for this correction is mandatory for audit compliance.");
      return;
    }

    setIsSubmittingCorrection(true);
    setCorrectionError(null);

    try {
      await createCorrection(correctingEntry.entryId, {
        expectedHeadEntryId: correctingEntry.entryId,
        correctionReason: correctionReason.trim(),
        content: {
          subjective: corrSubjective.trim() || undefined,
          objective: corrObjective.trim() || undefined,
          assessment: corrAssessment.trim() || undefined,
          plan: corrPlan.trim() || undefined,
        },
      });

      setCorrectingEntry(null);
      setSuccessMessage("Correction revision successfully appended to clinical record lineage.");
      await loadNotesForEncounter(selectedEncounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to append correction";
      setCorrectionError(msg);
    } finally {
      setIsSubmittingCorrection(false);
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
            <strong>Read-Only Mode:</strong> SOAP progress notes and corrections must be authored and signed by a licensed physician. You may review existing notes below.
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

        {/* Author SOAP Note Panel */}
        {isDoctor && (
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
            <div className="border-b border-[#E5E7EB] pb-2 flex items-center justify-between">
              <div>
                <h2 className="text-[14px] font-semibold text-[#111827]">
                  Author SOAP Progress Note
                </h2>
                <p className="text-[12px] text-[#6B7280]">
                  Document bedside follow-up, ward rounds, or clinical trajectory.
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#6B7280]">
                Append-only record
              </span>
            </div>

            <form onSubmit={handleSubmitSoapNote} className="space-y-3 pt-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* S: Subjective */}
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Subjective (S) — Patient Symptoms & Complaints <span className="text-[#DC2626]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Patient reports improvement; denies dyspnea or pain..."
                    value={subjective}
                    onChange={(e) => setSubjective(e.target.value)}
                    disabled={isSubmitting}
                    required
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                {/* O: Objective */}
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Objective (O) — Vitals, Exam & Diagnostic Findings
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Lungs clear bilaterally, heart sounds regular, SpO2 98% on room air..."
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                {/* A: Assessment */}
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Assessment (A) — Clinical Impression & Trajectory
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Resolving pneumonia, clinically stable on oral antibiotics..."
                    value={assessment}
                    onChange={(e) => setAssessment(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                {/* P: Plan */}
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Plan (P) — Management & Next Steps
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Complete 5-day antibiotic course; mobilize; discharge planning..."
                    value={plan}
                    onChange={(e) => setPlan(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedEncounterId || !subjective.trim()}
                  className="px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-[13px] rounded-[3px] shadow-none transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Signing SOAP Note..." : "Sign & Attest SOAP Note"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Existing Notes History Panel */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
          <div className="border-b border-[#E5E7EB] pb-2">
            <h3 className="font-semibold text-[14px] text-[#111827]">
              Progress Notes on Record ({notesEntries.length})
            </h3>
            <p className="text-[12px] text-[#6B7280]">
              SOAP entries, consultation notes, and correction lineages
            </p>
          </div>

          {notesEntries.length === 0 ? (
            <div className="py-8 text-center text-[#6B7280] text-[13px]">
              No progress notes recorded for this visit yet.
            </div>
          ) : (
            <div className="space-y-3">
              {notesEntries.map((note) => {
                const content = typeof note.content === "object" && note.content !== null ? (note.content as Record<string, unknown>) : {};
                const isCorrection = !!note.correctionRootEntryId;

                return (
                  <div
                    key={note.entryId}
                    className="p-3 border border-[#E5E7EB] rounded-[3px] bg-white space-y-2 text-[13px]"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-[#F3F4F6] pb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#111827]">
                          [{note.type}]
                        </span>
                        {isCorrection && (
                          <span className="text-[11px] font-mono text-[#D97706] font-medium">
                            [Correction Revision]
                          </span>
                        )}
                        <span className="font-medium text-[#111827]">
                          Dr. {note.author?.staffId || "Physician"}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-[12px]">
                        <span className="font-mono text-[#6B7280]">
                          {formatDateTime(note.recordedAt)}
                        </span>
                        {isDoctor && (
                          <button
                            onClick={() => handleOpenCorrection(note)}
                            className="text-[#2563EB] hover:underline cursor-pointer"
                          >
                            Correct
                          </button>
                        )}
                      </div>
                    </div>

                    {note.correctionReason && (
                      <div className="p-2 bg-[#FFFBEB] border border-[#FCD34D] rounded-[3px] text-[#92400E] text-[12px]">
                        <strong>Reason for correction:</strong> {note.correctionReason}
                      </div>
                    )}

                    {/* SOAP Sections */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[#374151]">
                      {Boolean(content.subjective) && (
                        <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-[#F9FAFB]">
                          <strong className="block text-[#111827] text-[12px] mb-0.5">Subjective (S):</strong>
                          <div>{String(content.subjective)}</div>
                        </div>
                      )}
                      {Boolean(content.objective) && (
                        <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-[#F9FAFB]">
                          <strong className="block text-[#111827] text-[12px] mb-0.5">Objective (O):</strong>
                          <div>{String(content.objective)}</div>
                        </div>
                      )}
                      {Boolean(content.assessment) && (
                        <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-[#F9FAFB]">
                          <strong className="block text-[#111827] text-[12px] mb-0.5">Assessment (A):</strong>
                          <div>{String(content.assessment)}</div>
                        </div>
                      )}
                      {Boolean(content.plan) && (
                        <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-[#F9FAFB]">
                          <strong className="block text-[#111827] text-[12px] mb-0.5">Plan (P):</strong>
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

        {/* Modal: Append-Only Correction */}
        {correctingEntry && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] max-w-xl w-full p-4 shadow-none space-y-3">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
                <div>
                  <h3 className="font-semibold text-[14px] text-[#111827]">Append Correction to Note</h3>
                  <p className="text-[12px] text-[#6B7280]">Record an audited revision to preserve clinical integrity</p>
                </div>
                <button
                  onClick={() => setCorrectingEntry(null)}
                  className="text-[#6B7280] hover:text-[#111827] text-[14px] cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {correctionError && (
                <div className="p-2 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px]">
                  {correctionError}
                </div>
              )}

              <form onSubmit={handleSubmitCorrection} className="space-y-2.5">
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Clinical Reason for Correction <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Corrected dosage typo, updated vital sign interpretation"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    required
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Revised Subjective
                  </label>
                  <textarea
                    rows={2}
                    value={corrSubjective}
                    onChange={(e) => setCorrSubjective(e.target.value)}
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Revised Objective
                  </label>
                  <textarea
                    rows={2}
                    value={corrObjective}
                    onChange={(e) => setCorrObjective(e.target.value)}
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Revised Assessment & Plan
                  </label>
                  <textarea
                    rows={2}
                    value={corrPlan}
                    onChange={(e) => setCorrPlan(e.target.value)}
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setCorrectingEntry(null)}
                    className="px-3 py-1.5 border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingCorrection || !correctionReason.trim()}
                    className="px-4 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmittingCorrection ? "Submitting..." : "Sign & Append Correction"}
                  </button>
                </div>
              </form>
            </div>
          </div>
      )}
    </div>
  );
}

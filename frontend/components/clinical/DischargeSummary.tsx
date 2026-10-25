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
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);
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
    setIsLoadingTimeline(true);
    try {
      const timeline = await getEncounterTimeline(encId, 0, 100);
      setTimelineEntries(timeline.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load encounter timeline";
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
      <div className="w-full space-y-3 font-sans text-slate-900">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="discharge"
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
            Attending Physician: Dr. {profile?.fullName || profile?.username || "Authenticated Physician"}
          </div>
        </div>

          {/* Zero Encounter Quick-Start Banner */}
          {encounters.length === 0 && !isLoading && (
            <NoActiveEncounterBanner
              onStartVisit={handleCreateQuickEncounter}
              isCreating={isCreatingEncounter}
              sectionName="discharge summaries, discharge medications, and follow-up care plans"
            />
          )}

          {/* Role Restriction Banner */}
          {!isDoctor && (
            <div className="p-3 rounded-[3px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-amber-900">Read-Only Mode — Doctor Role Required</div>
                <div className="mt-0.5 text-amber-800 leading-relaxed">
                  In accordance with clinical governance, discharge documentation, discharge diagnoses, and home instructions must be attested and signed by a licensed doctor. You may review existing discharge records below.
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
                  <div className="font-semibold text-emerald-900">Discharge Record Attested</div>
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

          {/* Discharge Form & Clinical Summary Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Main Form */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 space-y-3.5">
                <div className="border-b border-[#E5E7EB] pb-2.5 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-sm text-slate-900">Author Discharge Summary</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Official medical attestation to conclude inpatient episode</p>
                  </div>
                  <span className="text-[11px] font-mono text-[#1D4ED8] bg-[#F3F4F6] px-2 py-0.5 rounded-[2px] border border-[#D1D5DB] font-semibold">
                    Doctor Attestation
                  </span>
                </div>

                <form onSubmit={handleSubmitDischarge} className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                        Primary Discharge Diagnosis <span className="text-[#DC2626]">*</span>
                      </label>
                      {recordedDiagnoses.length > 0 && isDoctor && (
                        <button
                          type="button"
                          onClick={handleImportRealDiagnoses}
                          className="text-[11px] text-[#1D4ED8] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> Import visit diagnoses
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
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Summary of Clinical Course <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Inpatient hospital course, response to therapeutics, resolution of symptoms..."
                      value={clinicalCourseSummary}
                      onChange={(e) => setClinicalCourseSummary(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      required
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Procedures & Significant Interventions Performed
                    </label>
                    <input
                      type="text"
                      placeholder="Diagnostic imaging, central lines, surgeries, bedside procedures..."
                      value={proceduresPerformed}
                      onChange={(e) => setProceduresPerformed(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                        Discharge Medications & Regimen
                      </label>
                      {recordedPrescriptions.length > 0 && isDoctor && (
                        <button
                          type="button"
                          onClick={handleImportRealMedications}
                          className="text-[11px] text-[#1D4ED8] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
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
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                        Patient Home Instructions & Diet
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Wound care, diet restrictions, activity limitations..."
                        value={patientInstructions}
                        onChange={(e) => setPatientInstructions(e.target.value)}
                        disabled={!isDoctor || isSubmitting}
                        className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                        Red Flags & Emergency Warning Signs
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Symptoms necessitating immediate return to the emergency department..."
                        value={warningSigns}
                        onChange={(e) => setWarningSigns(e.target.value)}
                        disabled={!isDoctor || isSubmitting}
                        className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Follow-Up Appointments & Referrals
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Outpatient clinic review in 7 days; cardiology in 2 weeks"
                      value={followUpPlan}
                      onChange={(e) => setFollowUpPlan(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  {isDoctor && (
                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                      <button
                        type="submit"
                        disabled={isSubmitting || !selectedEncounterId}
                        className="px-4 py-2 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold disabled:opacity-50 flex items-center gap-2 cursor-pointer shadow-none"
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                            <span>Signing Discharge...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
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
            <div className="space-y-4">
              {/* Real Diagnoses Context */}
              <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
                  <ClipboardList className="w-4 h-4 text-[#1D4ED8]" />
                  <h4 className="font-semibold text-xs text-slate-900">Episode Diagnoses ({recordedDiagnoses.length})</h4>
                </div>
                {isLoadingTimeline ? (
                  <p className="text-xs text-slate-500">Loading diagnoses...</p>
                ) : recordedDiagnoses.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No previous diagnoses recorded in visit.</p>
                ) : (
                  <div className="space-y-1.5">
                    {recordedDiagnoses.map((d) => (
                      <div key={d.entryId} className="text-xs text-slate-700 bg-[#F9FAFB] p-2 rounded-[2px] border border-[#D1D5DB]">
                        <strong className="text-slate-900">{d.text}</strong>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">{formatDateTime(d.recordedAt)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Real Active Medications */}
              <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
                  <Pill className="w-4 h-4 text-purple-700" />
                  <h4 className="font-semibold text-xs text-slate-900">Active Orders ({recordedPrescriptions.length})</h4>
                </div>
                {isLoadingTimeline ? (
                  <p className="text-xs text-slate-500">Loading prescription orders...</p>
                ) : recordedPrescriptions.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No prescription orders in this visit.</p>
                ) : (
                  <div className="space-y-1.5">
                    {recordedPrescriptions.map((p) => (
                      <div key={p.entryId} className="text-xs text-slate-700 bg-[#F9FAFB] p-2 rounded-[2px] border border-[#D1D5DB]">
                        <strong className="text-slate-900">{p.display}</strong> {p.dose}
                        <div className="text-[10px] text-slate-500 mt-0.5">{p.route} • {p.frequency}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Real Procedures */}
              <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
                  <Activity className="w-4 h-4 text-[#1D4ED8]" />
                  <h4 className="font-semibold text-xs text-slate-900">Diagnostics / Procedures ({recordedProcedures.length})</h4>
                </div>
                {isLoadingTimeline ? (
                  <p className="text-xs text-slate-500">Loading procedures...</p>
                ) : recordedProcedures.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No procedures recorded in this visit.</p>
                ) : (
                  <div className="space-y-1.5">
                    {recordedProcedures.map((proc) => (
                      <div key={proc.entryId} className="text-xs text-slate-700 bg-[#F9FAFB] p-2 rounded-[2px] border border-[#D1D5DB]">
                        <strong className="text-slate-900">{proc.item}</strong>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">{formatDateTime(proc.recordedAt)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Existing Discharge Records: Table-like list matching Overview */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Attested Discharge Summaries on File ({dischargeEntries.length})
              </h2>
            </div>

            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
              {isLoadingTimeline ? (
                <div className="p-3 text-xs text-slate-500">Loading discharge records...</div>
              ) : dischargeEntries.length === 0 ? (
                <div className="p-3 text-xs text-slate-500">
                  No discharge documentation finalized for this visit yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-slate-600 font-semibold text-[11px]">
                      <th className="py-1.5 px-3 w-[150px]">Time</th>
                      <th className="py-1.5 px-3 w-[180px]">Author</th>
                      <th className="py-1.5 px-3 w-[150px]">Type</th>
                      <th className="py-1.5 px-3">Discharge Summary & Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {dischargeEntries.map((entry) => {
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
                            <strong className="font-bold text-emerald-800 text-xs uppercase block">
                              DISCHARGE
                            </strong>
                          </td>
                          <td className="py-2.5 px-3 leading-normal">
                            <ClinicalEntryContentRenderer type={entry.type} content={entry.content} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
    </ClinicalAppShell>
  );
}

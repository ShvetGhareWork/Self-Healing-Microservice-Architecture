"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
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
import ClinicalAppShell from "./ClinicalAppShell";
import PatientWorkspaceTabBar from "./PatientWorkspaceTabBar";
import InactivityLogout from "./InactivityLogout";
import {
  Calendar,
  Clock,
  Droplet,
  Mail,
  ShieldCheck,
  AlertCircle,
  PlusCircle,
  CheckCircle2,
  FileHeart,
  Pill,
  ClipboardList,
  AlertTriangle,
  RefreshCw,
  Layers,
  Activity,
  History,
  X,
  MessageSquare,
  FlaskConical,
  Stethoscope,
  Send,
  UserCheck,
  Check,
  Bed
} from "lucide-react";

interface PatientOverviewProps {
  patientId: string | number;
}

export default function PatientOverview({ patientId }: PatientOverviewProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Patient Demographics State (Patient Service)
  const [patient, setPatient] = useState<PatientDto | null>(null);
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

  // Filter State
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

  // 1. Fetch Patient Demographics from Patient Service
  const loadPatient = useCallback(async () => {
    setIsLoadingPatient(true);
    setPatientError(null);
    try {
      const p = await getPatientById(patientId);
      setPatient(p);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load patient demographics";
      setPatientError(msg);
    } finally {
      setIsLoadingPatient(false);
    }
  }, [patientId]);

  // 2. Fetch Encounters from Clinical Service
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

  // Initial Data Load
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

      // Refresh timeline & flags
      await loadTimelineAndFlags(selectedEncounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record doctor response";
      setResponseError(msg);
    } finally {
      setIsSubmittingResponse(false);
    }
  };

  // Helper formatting functions
  const formatBloodGroup = (bg: string | undefined): string => {
    if (!bg) return "Unknown";
    return bg
      .replace("_POSITIVE", "+")
      .replace("_NEGATIVE", "-")
      .replace("_", " ");
  };

  const calculateAge = (dobString: string | undefined): string => {
    if (!dobString) return "N/A";
    const birth = new Date(dobString);
    if (isNaN(birth.getTime())) return "N/A";
    const diff = Date.now() - birth.getTime();
    const ageDate = new Date(diff);
    const age = Math.abs(ageDate.getUTCFullYear() - 1970);
    return `${age} yrs`;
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

  const diagnosesEntries = useMemo(() => {
    return timelineEntries.filter((e) => e.type === "DIAGNOSIS");
  }, [timelineEntries]);

  const vitalsEntries = useMemo(() => {
    return timelineEntries.filter((e) => e.type === "VITALS");
  }, [timelineEntries]);

  const latestVitals = useMemo(() => {
    return vitalsEntries.length > 0 ? vitalsEntries[0] : null;
  }, [vitalsEntries]);

  const prescriptionEntries = useMemo(() => {
    return timelineEntries.filter(
      (e) => e.type === "PRESCRIPTION" || e.type === "LAB_ORDER" || e.type === "IMAGING_ORDER"
    );
  }, [timelineEntries]);

  const isDoctor = useMemo(() => {
    return profile?.roles?.includes("DOCTOR") || false;
  }, [profile]);

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  return (
    <ClinicalAppShell activeNav="directory" title="Bedside Care Workspace">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="overview"
          patientName={patientDisplayName}
          mrn={patient?.patientId || (patient ? `#${patient.id}` : undefined)}
        />

        <div className="space-y-6">
        {/* 1. Patient Demographics Banner */}
        {isLoadingPatient ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs animate-pulse space-y-4">
            <div className="h-6 bg-slate-200 rounded w-1/3" />
            <div className="h-4 bg-slate-100 rounded w-1/2" />
          </div>
        ) : patientError ? (
          <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-rose-900">Patient demographics unavailable</div>
                <div className="text-xs text-rose-700 mt-0.5">{patientError}</div>
              </div>
            </div>
            <button
              onClick={loadPatient}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 text-xs font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        ) : patient ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs relative overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-200/80 text-teal-700 font-bold text-2xl flex items-center justify-center shadow-2xs shrink-0">
                  {(patient.firstName?.[0] || patient.name?.[0] || "P").toUpperCase()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                      {patientDisplayName}
                    </h2>
                    <span className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-200/60">
                      ID: {patient.patientId || `#${patient.id}`}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 capitalize">
                      {patient.gender || "Unspecified"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold text-slate-800">{calculateAge(patient.birthDate)}</span>
                      <span className="text-slate-400 text-[11px]">({patient.birthDate || "DOB N/A"})</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Droplet className="w-3.5 h-3.5 text-rose-500" />
                      <span>Blood Group:</span>
                      <span className="font-bold text-rose-700">
                        {formatBloodGroup(patient.bloodGroup)}
                      </span>
                    </div>

                    {patient.email && (
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>{patient.email}</span>
                      </div>
                    )}

                    {patient.attendingDoctorName && (
                      <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                        <Stethoscope className="w-3.5 h-3.5 text-[#006a61]" />
                        <span>Attending: <strong>{patient.attendingDoctorName}</strong></span>
                      </div>
                    )}

                    {(patient.wardNumber || patient.bedNumber) && (
                      <div className="flex items-center gap-1.5 text-[#006a61] font-semibold bg-[#eff4ff] px-2 py-0.5 rounded border border-[#006a61]/20">
                        <Bed className="w-3.5 h-3.5 text-[#006a61]" />
                        <span>{patient.wardNumber || "Ward"} · Bed #{patient.bedNumber || "Unassigned"}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Patient Service Ingress Badge */}
              <div className="flex flex-col sm:flex-row items-start lg:items-end gap-2 shrink-0">
                <div className="text-[11px] text-[#006a61] flex items-center gap-1.5 bg-[#eff4ff] px-3 py-1.5 rounded-lg border border-[#006a61]/20 font-medium">
                  <ShieldCheck className="w-4 h-4 text-[#006a61]" />
                  <span>Verified Demographics • Patient Service</span>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* 2. Encounter Ribbon & Selection Bar (Clinical Service) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#006a61]" />
              <h3 className="font-bold text-sm text-[#0b1c30]">Clinical Encounters</h3>
              <span className="text-[11px] font-mono text-[#006a61] bg-[#eff4ff] px-2 py-0.5 rounded font-bold">
                {encounters.length} Episode{encounters.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsNewEncounterModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white font-semibold text-xs shadow-xs transition-all"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Start New Encounter
              </button>

              <button
                onClick={loadEncounters}
                disabled={isLoadingEncounters}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-all disabled:opacity-50"
                title="Refresh Encounters"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingEncounters ? "animate-spin text-[#006a61]" : ""}`} />
              </button>
            </div>
          </div>

          {/* Encounters Selector Tabs */}
          {isLoadingEncounters ? (
            <div className="flex gap-2 animate-pulse overflow-x-auto pb-1">
              <div className="h-10 bg-slate-100 rounded-xl w-48 shrink-0" />
              <div className="h-10 bg-slate-100 rounded-xl w-48 shrink-0" />
            </div>
          ) : encountersError ? (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-between">
              <span>{encountersError}</span>
              <button onClick={loadEncounters} className="underline text-rose-800 font-semibold">Retry</button>
            </div>
          ) : encounters.length === 0 ? (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#eff4ff] text-[#006a61] mx-auto flex items-center justify-center">
                <History className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-[#0b1c30]">No Clinical Encounters on Record</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                This patient does not have an active bedside clinical encounter in Clinical Service yet. Start an encounter to begin documenting care, recording vitals, and authoring notes.
              </p>
              <button
                onClick={() => setIsNewEncounterModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white font-semibold text-xs shadow-xs transition-all"
              >
                Initialize Clinical Encounter
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {encounters.map((enc, idx) => {
                const isSelected = enc.encounterId === selectedEncounterId;
                const authorDisplay = enc.createdBy?.staffId || enc.createdBy?.role || "Staff";
                const createdDate = formatDateTime(enc.createdAt);

                return (
                  <button
                    key={enc.encounterId}
                    onClick={() => setSelectedEncounterId(enc.encounterId)}
                    className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-all duration-150 shrink-0 ${
                      isSelected
                        ? "bg-[#eff4ff] border-[#006a61] text-[#006a61] shadow-2xs font-bold"
                        : "bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    <div className={`w-2 h-2 rounded-full ${isSelected ? "bg-[#006a61]" : "bg-slate-300"}`} />
                    <div className="text-left">
                      <div className="flex items-center gap-1.5">
                        <span className={isSelected ? "text-[#006a61]" : "text-slate-800"}>Encounter #{idx + 1}</span>
                        {idx === 0 && (
                          <span className="text-[9px] uppercase px-1.5 py-0.2 bg-[#86f2e4] text-[#006f66] rounded font-mono font-bold">
                            Latest
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        {createdDate} • {authorDisplay}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Bedside Summary Metric Cards */}
        {selectedEncounterId && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Diagnoses Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-bold text-[#0b1c30]">
                  <ClipboardList className="w-4 h-4 text-[#006a61]" /> Active Diagnoses
                </span>
                <span className="text-[10px] font-mono font-bold text-[#006a61] bg-[#eff4ff] px-1.5 py-0.5 rounded">
                  {diagnosesEntries.length}
                </span>
              </div>
              {diagnosesEntries.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  {diagnosesEntries.slice(0, 3).map((d) => {
                    const contentObj = typeof d.content === "object" && d.content !== null ? (d.content as Record<string, unknown>) : {};
                    const title = String(contentObj.diagnosis || contentObj.condition || contentObj.chiefComplaint || "Clinical Finding");
                    return (
                      <div key={d.entryId} className="text-xs text-slate-700 font-medium truncate flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#006a61] shrink-0" />
                        <span className="truncate">{title}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 pt-1 italic">
                  No diagnosis entries recorded in this encounter yet.
                </p>
              )}
            </div>

            {/* Vitals Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-bold text-[#0b1c30]">
                  <FileHeart className="w-4 h-4 text-rose-500" /> Latest Vitals
                </span>
                <span className="text-[10px] font-mono font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                  {vitalsEntries.length > 0 ? "Recorded" : "None"}
                </span>
              </div>
              {latestVitals ? (
                <div className="pt-1 text-xs text-slate-700 space-y-1">
                  {(() => {
                    const content = typeof latestVitals.content === "object" && latestVitals.content !== null
                      ? (latestVitals.content as Record<string, unknown>)
                      : {};
                    const bp = content.bloodPressure || (content.systolic ? `${content.systolic}/${content.diastolic} mmHg` : null);
                    const hr = content.heartRate || content.pulse;
                    const spo2 = content.spo2 || content.spO2;
                    return (
                      <>
                        {bp && <div>BP: <strong className="text-slate-900">{String(bp)}</strong></div>}
                        {hr && <div>Pulse: <strong className="text-slate-900">{String(hr)} bpm</strong></div>}
                        {spo2 && <div>SpO2: <strong className="text-slate-900">{String(spo2)}%</strong></div>}
                        {!bp && !hr && !spo2 && <div className="truncate text-slate-500">Vitals logged at {formatDateTime(latestVitals.recordedAt)}</div>}
                      </>
                    );
                  })()}
                </div>
              ) : (
                <p className="text-xs text-slate-400 pt-1 italic">
                  No vitals entries recorded in this encounter yet.
                </p>
              )}
            </div>

            {/* Orders & Prescriptions Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-bold text-[#0b1c30]">
                  <Pill className="w-4 h-4 text-purple-600" /> Active Orders
                </span>
                <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded">
                  {prescriptionEntries.length}
                </span>
              </div>
              {prescriptionEntries.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  {prescriptionEntries.slice(0, 3).map((p) => {
                    const content = typeof p.content === "object" && p.content !== null ? (p.content as Record<string, unknown>) : {};
                    const title = String(content.medicationDisplay || content.orderType || content.testName || p.type);
                    return (
                      <div key={p.entryId} className="text-xs text-slate-700 font-medium truncate flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0" />
                        <span className="truncate">{title}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 pt-1 italic">
                  No active orders recorded in this encounter yet.
                </p>
              )}
            </div>

            {/* Alerts Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-bold text-[#0b1c30]">
                  <AlertTriangle className="w-4 h-4 text-amber-500" /> Urgent Flags
                </span>
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  flags.length > 0 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"
                }`}>
                  {flags.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 pt-1 leading-relaxed">
                {flags.length > 0
                  ? `${flags.length} nurse flag${flags.length === 1 ? "" : "s"} require clinical review.`
                  : "No urgent nurse flags pending for this encounter."}
              </p>
            </div>
          </div>
        )}

        {/* 4. Doctor-Nurse Communication Flags Section */}
        {selectedEncounterId && flags.length > 0 && (
          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                <h3 className="font-bold text-sm text-[#0b1c30] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600" /> Nurse Flags for Doctor ({flags.length})
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">Two-way Attributable Communication</span>
            </div>

            <div className="space-y-3">
              {flags.map((flag) => {
                const content = typeof flag.content === "object" && flag.content !== null ? (flag.content as Record<string, unknown>) : {};
                const priority = String(content.priority || "ROUTINE");
                const message = String(content.message || content.note || "Nurse clinical alert requiring doctor review");
                const responses = flagResponses[flag.entryId] || [];
                const hasDoctorResponse = responses.length > 0;

                return (
                  <div
                    key={flag.entryId}
                    className="bg-white border border-amber-200/90 rounded-xl p-4.5 space-y-3 shadow-2xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded font-mono ${
                          priority === "STAT" || priority === "URGENT"
                            ? "bg-rose-100 text-rose-800 border border-rose-300"
                            : "bg-amber-100 text-amber-800 border border-amber-300"
                        }`}>
                          {priority}
                        </span>
                        <span className="text-xs font-bold text-slate-800">
                          Nurse Flag #{flag.entryId.slice(0, 8)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          by {flag.author?.staffId || "NURSE"} at {formatDateTime(flag.recordedAt)}
                        </span>
                      </div>

                      {/* Doctor Action Button */}
                      {isDoctor && (
                        <button
                          onClick={() => {
                            setRespondingToFlag(flag);
                            setFlagResponseText("");
                            setFlagResponsePlan("");
                            setResponseError(null);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eff4ff] hover:bg-[#dbe7ff] text-[#006a61] border border-[#006a61]/30 text-xs font-semibold transition-all shrink-0"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{hasDoctorResponse ? "Add Follow-up Response" : "Respond to Flag"}</span>
                        </button>
                      )}
                    </div>

                    <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {message}
                    </div>

                    {/* Linked Doctor Responses */}
                    {hasDoctorResponse && (
                      <div className="pl-4 border-l-2 border-[#006a61] space-y-2 mt-2">
                        <div className="text-[11px] font-bold text-[#006a61] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Doctor Response Recorded:
                        </div>
                        {responses.map((resp) => {
                          const respContent = typeof resp.content === "object" && resp.content !== null ? (resp.content as Record<string, unknown>) : {};
                          const respText = String(respContent.response || respContent.message || "Acknowledged and evaluated");
                          const respPlan = respContent.plan ? String(respContent.plan) : null;

                          return (
                            <div key={resp.entryId} className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-800 space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-slate-500">
                                <span>Author: <strong className="text-[#006a61]">{resp.author?.staffId}</strong> ({resp.author?.role})</span>
                                <span>{formatDateTime(resp.recordedAt)}</span>
                              </div>
                              <p className="mt-1">{respText}</p>
                              {respPlan && (
                                <div className="text-[11px] text-[#006a61] mt-1 pt-1 border-t border-slate-200 font-medium">
                                  <strong>Plan:</strong> {respPlan}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. Chronological Care Timeline Section */}
        {selectedEncounterId && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-[#0b1c30]">Clinical Entry Stream</h3>
                <p className="text-xs text-slate-500">
                  Append-only immutable record for selected encounter #{selectedEncounterId.slice(0, 8)}
                </p>
              </div>

              {/* Timeline Filters */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                {[
                  { id: "ALL", label: "All Entries" },
                  { id: "DOCTOR", label: "Doctor" },
                  { id: "NURSE", label: "Nurse" },
                  { id: "VITALS", label: "Vitals" },
                  { id: "ORDERS", label: "Orders & Rx" },
                  { id: "FLAGS", label: "Flags" },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setTimelineFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                      timelineFilter === f.id
                        ? "bg-[#006a61] text-white shadow-2xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Timeline Stream */}
            {isLoadingTimeline ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-20 bg-slate-100 rounded-xl w-full" />
                <div className="h-20 bg-slate-100 rounded-xl w-full" />
              </div>
            ) : timelineError ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
                {timelineError}
              </div>
            ) : filteredTimeline.length === 0 ? (
              <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
                <Activity className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold">No entries recorded in this category yet.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredTimeline.map((entry) => {
                  const content = typeof entry.content === "object" && entry.content !== null ? (entry.content as Record<string, unknown>) : {};
                  const isDoc = entry.author?.role === "DOCTOR";

                  return (
                    <div
                      key={entry.entryId}
                      className="p-4.5 rounded-xl border border-slate-200/90 bg-white hover:border-[#006a61]/30 transition-all shadow-2xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded ${
                            isDoc ? "bg-teal-50 text-[#006a61] border border-teal-200" : "bg-purple-50 text-purple-700 border border-purple-200"
                          }`}>
                            {entry.type}
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            {entry.author?.staffId || "Staff"}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            ({entry.author?.role})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400 text-[11px]">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{formatDateTime(entry.recordedAt)}</span>
                        </div>
                      </div>

                      {/* Content representation */}
                      <div className="text-xs text-slate-700 space-y-2 leading-relaxed">
                        {entry.type === "VITALS" && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                            {Boolean(content.systolic) && <div><span className="text-slate-400">BP:</span> <strong>{String(content.systolic)}/{String(content.diastolic)}</strong> mmHg</div>}
                            {Boolean(content.heartRate) && <div><span className="text-slate-400">Heart Rate:</span> <strong>{String(content.heartRate)}</strong> bpm</div>}
                            {Boolean(content.spo2) && <div><span className="text-slate-400">SpO2:</span> <strong>{String(content.spo2)}</strong>%</div>}
                            {Boolean(content.temperature) && <div><span className="text-slate-400">Temp:</span> <strong>{String(content.temperature)}</strong>°C</div>}
                          </div>
                        )}

                        {entry.type === "DIAGNOSIS" && (
                          <div className="bg-[#eff4ff] p-3 rounded-lg border border-[#006a61]/20 space-y-1">
                            <div className="font-bold text-[#006a61]">{String(content.diagnosis || "Clinical Diagnosis")}</div>
                            {Boolean(content.clinicalReasoning) && <div className="text-slate-600 text-[11px]">{String(content.clinicalReasoning)}</div>}
                          </div>
                        )}

                        {entry.type === "PRESCRIPTION" && (
                          <div className="bg-purple-50/60 p-3 rounded-lg border border-purple-200 space-y-1">
                            <div className="font-bold text-purple-900">{String(content.medicationDisplay || "Prescription Order")}</div>
                            <div className="text-slate-600 text-[11px]">
                              Dose: {String(content.doseValue || "")} {String(content.doseUnit || "")} • Route: {String(content.route || "")} • Freq: {String(content.frequency || "")}
                            </div>
                          </div>
                        )}

                        {["SOAP_NOTE", "NURSING_NOTE", "CONSULTATION", "DISCHARGE"].includes(entry.type) && (
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5">
                            {Boolean(content.chiefComplaint) && <div><strong className="text-slate-800">Chief Complaint:</strong> {String(content.chiefComplaint)}</div>}
                            {Boolean(content.subjective) && <div><strong className="text-slate-800">S:</strong> {String(content.subjective)}</div>}
                            {Boolean(content.objective) && <div><strong className="text-slate-800">O:</strong> {String(content.objective)}</div>}
                            {Boolean(content.assessment) && <div><strong className="text-slate-800">A:</strong> {String(content.assessment)}</div>}
                            {Boolean(content.plan) && <div><strong className="text-slate-800">P:</strong> {String(content.plan)}</div>}
                            {Boolean(content.note) && <div>{String(content.note)}</div>}
                            {Boolean(content.clinicalCourseSummary) && <div><strong className="text-slate-800">Summary:</strong> {String(content.clinicalCourseSummary)}</div>}
                          </div>
                        )}

                        {entry.type === "FLAG_FOR_DOCTOR" && (
                          <div className="bg-amber-50 p-3 rounded-lg border border-amber-200 text-amber-900">
                            <strong>Flag:</strong> {String(content.message || content.note || "Alert")}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: Start New Encounter */}
      {isNewEncounterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0b1c30]">Start Clinical Encounter</h3>
              <button
                onClick={() => setIsNewEncounterModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createEncounterError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{createEncounterError}</span>
              </div>
            )}

            <form onSubmit={handleCreateEncounter} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Department / Ward
                </label>
                <input
                  type="text"
                  value={newEncounterDepartment}
                  onChange={(e) => setNewEncounterDepartment(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Admission / Care Reason
                </label>
                <input
                  type="text"
                  value={newEncounterReason}
                  onChange={(e) => setNewEncounterReason(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61] transition-all"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsNewEncounterModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingEncounter}
                  className="px-5 py-2.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  {isCreatingEncounter ? "Initializing..." : "Create Encounter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Doctor Response to Nurse Flag */}
      {respondingToFlag && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0b1c30]">Doctor Response to Nurse Flag</h3>
              <button
                onClick={() => setRespondingToFlag(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-xs text-amber-900">
              <div className="font-bold text-amber-800">Original Nurse Flag:</div>
              <div className="mt-1">
                {String(
                  (respondingToFlag.content as Record<string, unknown>)?.message ||
                  (respondingToFlag.content as Record<string, unknown>)?.note ||
                  "Alert"
                )}
              </div>
            </div>

            {responseError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{responseError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitFlagResponse} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Doctor Clinical Assessment / Response
                </label>
                <textarea
                  rows={3}
                  value={flagResponseText}
                  onChange={(e) => setFlagResponseText(e.target.value)}
                  placeholder="Record doctor findings, clinical guidance, or evaluation..."
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Action Plan (Optional)
                </label>
                <input
                  type="text"
                  value={flagResponsePlan}
                  onChange={(e) => setFlagResponsePlan(e.target.value)}
                  placeholder="e.g. Adjust dose, order repeat BMP in morning, continue monitoring"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006a61] transition-all"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setRespondingToFlag(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingResponse || !flagResponseText.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  {isSubmittingResponse ? "Submitting..." : "Sign & Record Response"}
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

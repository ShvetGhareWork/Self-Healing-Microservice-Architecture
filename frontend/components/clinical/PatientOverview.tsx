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
import {
  parseEntryContent,
  highlightClinicalTerms,
  ClinicalFormattedText,
  ClinicalSectionRow,
} from "./ClinicalTextFormatter";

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
              <h3 className="font-bold text-sm text-[#0b1c30]">Clinical Visits</h3>
              <span className="text-[11px] font-mono text-[#006a61] bg-[#eff4ff] px-2 py-0.5 rounded font-bold">
                {encounters.length} Visit{encounters.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsNewEncounterModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white font-semibold text-xs shadow-xs transition-all"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Start New Visit
              </button>

              <button
                onClick={loadEncounters}
                disabled={isLoadingEncounters}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-all disabled:opacity-50"
                title="Refresh Visits"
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
              <h4 className="text-sm font-bold text-[#0b1c30]">No Clinical Visits on Record</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                This patient does not have an active bedside clinical visit on record yet. Start a visit to begin documenting care, recording vitals, and authoring notes.
              </p>
              <button
                onClick={() => setIsNewEncounterModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white font-semibold text-xs shadow-xs transition-all"
              >
                Start Clinical Visit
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
                        <span className={isSelected ? "text-[#006a61]" : "text-slate-800"}>Visit #{idx + 1}</span>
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
                    const contentObj = parseEntryContent(d.content);
                    const title = String(contentObj.diagnosis || contentObj.primaryDiagnosis || contentObj.condition || contentObj.chiefComplaint || "Clinical Finding");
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
                  No diagnosis entries recorded in this visit yet.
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
                    const content = parseEntryContent(latestVitals.content);
                    let bp = content.bloodPressure || (content.systolic ? `${content.systolic}/${content.diastolic} mmHg` : null);
                    let hr = content.heartRate || content.pulse;
                    let spo2 = content.spo2 || content.spO2;
                    let temp = content.temperature;
                    if (Array.isArray(content.measurements)) {
                      let sys: any = null, dia: any = null;
                      for (const m of content.measurements) {
                        const t = String(m.measurementType || "").toLowerCase();
                        if (t.includes("systolic")) sys = m.numericValue;
                        else if (t.includes("diastolic")) dia = m.numericValue;
                        else if (t.includes("heart") || t.includes("pulse")) hr = m.numericValue;
                        else if (t.includes("spo2") || t.includes("oxygen")) spo2 = m.numericValue;
                        else if (t.includes("temp")) temp = m.numericValue;
                      }
                      if (sys && dia) bp = `${sys}/${dia} mmHg`;
                    }
                    return (
                      <>
                        {bp && <div>BP: <strong className="text-slate-900">{String(bp)}</strong></div>}
                        {hr && <div>Pulse: <strong className="text-slate-900">{String(hr)} bpm</strong></div>}
                        {spo2 && <div>SpO2: <strong className="text-slate-900">{String(spo2)}%</strong></div>}
                        {!bp && !hr && !spo2 && temp && <div>Temp: <strong className="text-slate-900">{String(temp)}°C</strong></div>}
                        {!bp && !hr && !spo2 && !temp && <div className="truncate text-slate-500">Vitals logged at {formatDateTime(latestVitals.recordedAt)}</div>}
                      </>
                    );
                  })()}
                </div>
              ) : (
                <p className="text-xs text-slate-400 pt-1 italic">
                  No vitals entries recorded in this visit yet.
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
                    const content = parseEntryContent(p.content);
                    const item0 = Array.isArray(content.items) && content.items.length > 0 ? content.items[0] : null;
                    const title = String(content.medicationDisplay || item0?.medicationDisplay || content.requestedItem || content.orderType || content.testName || p.type);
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
                  No active orders recorded in this visit yet.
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
                  : "No urgent nurse flags pending for this visit."}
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
                  Append-only immutable record for selected visit #{selectedEncounterId.slice(0, 8)}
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
                  const content = parseEntryContent(entry.content);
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
                        {/* 1. CONSULTATION */}
                        {entry.type === "CONSULTATION" && (
                          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 space-y-3.5 divide-y divide-slate-200/60">
                            {Boolean(content.chiefComplaint) && (
                              <ClinicalSectionRow label="Chief Complaint" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.chiefComplaint)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.historyOfPresentIllness) && (
                              <ClinicalSectionRow label="History of Present Illness (HPI)" badgeColor="slate">
                                <ClinicalFormattedText text={String(content.historyOfPresentIllness)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.relevantHistory) && (
                              <ClinicalSectionRow label="Relevant Medical / Surgical History" badgeColor="slate">
                                <ClinicalFormattedText text={String(content.relevantHistory)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.reason && !content.chiefComplaint) && (
                              <ClinicalSectionRow label="Reason / Indication" badgeColor="slate">
                                <ClinicalFormattedText text={String(content.reason)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.response) && (
                              <ClinicalSectionRow label="Clinical Response" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.response)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.note) && (
                              <ClinicalSectionRow label="Clinical Notes" badgeColor="slate">
                                <ClinicalFormattedText text={String(content.note)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {/* 2. FINDINGS */}
                        {entry.type === "FINDINGS" && (
                          <div className="bg-teal-50/40 p-4 rounded-xl border border-teal-200/70 space-y-3.5 divide-y divide-teal-200/40">
                            {Boolean(content.clinicalFindings || content.physicalExam) && (
                              <ClinicalSectionRow label="Physical Examination Findings" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.clinicalFindings || content.physicalExam)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.examinationNotes) && (
                              <ClinicalSectionRow label="Exam Notes & Observations" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.examinationNotes)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.note && !content.clinicalFindings && !content.physicalExam) && (
                              <ClinicalSectionRow label="Findings" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.note)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {/* 3. DIAGNOSIS */}
                        {entry.type === "DIAGNOSIS" && (
                          <div className="bg-[#eff4ff]/80 p-4 rounded-xl border border-[#006a61]/20 space-y-3 divide-y divide-[#006a61]/10">
                            <ClinicalSectionRow label="Primary Diagnosis" badgeColor="teal">
                              <div className="font-bold text-[#006a61] text-sm leading-snug">
                                {highlightClinicalTerms(String(content.diagnosis || content.primaryDiagnosis || "Clinical Diagnosis"))}
                              </div>
                            </ClinicalSectionRow>
                            {Boolean(content.clinicalReasoning) && (
                              <ClinicalSectionRow label="Clinical Reasoning & Evidence" badgeColor="slate">
                                <ClinicalFormattedText text={String(content.clinicalReasoning)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {/* 4. DIFFERENTIAL */}
                        {entry.type === "DIFFERENTIAL" && (
                          <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200/70 space-y-3 divide-y divide-amber-200/50">
                            <ClinicalSectionRow label="Differential Diagnoses Considered" badgeColor="amber">
                              {Array.isArray(content.diagnoses) ? (
                                <ul className="space-y-1.5 pt-0.5">
                                  {content.diagnoses.map((diag: any, idx: number) => (
                                    <li key={idx} className="flex items-start gap-2.5 text-xs text-amber-950 font-medium">
                                      <span className="w-4.5 h-4.5 rounded-md bg-white border border-amber-300 text-amber-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5 shadow-2xs">
                                        {idx + 1}
                                      </span>
                                      <span className="flex-1 pt-0.5">{highlightClinicalTerms(String(diag))}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : Boolean(content.diagnoses) ? (
                                <ClinicalFormattedText text={String(content.diagnoses)} ordered />
                              ) : null}
                            </ClinicalSectionRow>
                            {Boolean(content.reasoning) && (
                              <ClinicalSectionRow label="Differential Rationale" badgeColor="slate">
                                <ClinicalFormattedText text={String(content.reasoning)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {/* 5. TREATMENT_PLAN */}
                        {entry.type === "TREATMENT_PLAN" && (
                          <div className="bg-emerald-50/40 p-4 rounded-xl border border-emerald-200/70 space-y-3 divide-y divide-emerald-200/50">
                            {Boolean(content.plan || content.response) && (
                              <ClinicalSectionRow label="Immediate Management Plan" badgeColor="emerald">
                                <ClinicalFormattedText text={String(content.plan || content.response)} ordered />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.instructions) && (
                              <ClinicalSectionRow label="Care Instructions" badgeColor="emerald">
                                <ClinicalFormattedText text={String(content.instructions)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {/* 6. FOLLOW_UP */}
                        {entry.type === "FOLLOW_UP" && (
                          <div className="bg-sky-50/50 p-4 rounded-xl border border-sky-200/70 space-y-3 divide-y divide-sky-200/50">
                            {Boolean(content.instructions || content.response) && (
                              <ClinicalSectionRow label="Follow-Up Instructions" badgeColor="sky">
                                <ClinicalFormattedText text={String(content.instructions || content.response)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.interval || content.followUpDate) && (
                              <div className="flex flex-wrap items-center gap-4 pt-2">
                                {Boolean(content.interval) && (
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Interval:</span>
                                    <span className="font-semibold text-xs text-sky-950 bg-white px-2 py-0.5 rounded border border-sky-200 shadow-2xs">
                                      {String(content.interval)}
                                    </span>
                                  </div>
                                )}
                                {Boolean(content.followUpDate) && (
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Date:</span>
                                    <span className="font-semibold text-xs text-sky-950 bg-white px-2 py-0.5 rounded border border-sky-200 shadow-2xs">
                                      {String(content.followUpDate)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                            {Boolean(content.precautions) && (
                              <div className="bg-amber-50/90 p-3.5 rounded-xl border border-amber-200/80 space-y-1.5 mt-2 shadow-2xs">
                                <div className="flex items-center gap-1.5 text-amber-900 font-bold text-xs">
                                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                  <span>Warning Signs & Precautions (Red Flags)</span>
                                </div>
                                <div className="pl-5">
                                  <ClinicalFormattedText text={String(content.precautions)} />
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* 7. SOAP_NOTE */}
                        {entry.type === "SOAP_NOTE" && (
                          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 space-y-3 divide-y divide-slate-200/60">
                            {Boolean(content.subjective) && (
                              <ClinicalSectionRow label="Subjective (S)" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.subjective)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.objective) && (
                              <ClinicalSectionRow label="Objective (O)" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.objective)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.assessment) && (
                              <ClinicalSectionRow label="Assessment (A)" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.assessment)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.plan) && (
                              <ClinicalSectionRow label="Plan (P)" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.plan)} ordered />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.note) && (
                              <ClinicalSectionRow label="Notes" badgeColor="slate">
                                <ClinicalFormattedText text={String(content.note)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {/* 8. PRESCRIPTION */}
                        {entry.type === "PRESCRIPTION" && (
                          <div className="bg-purple-50/60 p-4 rounded-xl border border-purple-200/80 space-y-2.5">
                            {Array.isArray(content.items) && content.items.length > 0 ? (
                              <div className="space-y-2 divide-y divide-purple-200/50">
                                {content.items.map((item: any, idx: number) => (
                                  <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs pt-2 first:pt-0">
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-2">
                                        <span className="w-4 h-4 rounded bg-purple-100 text-purple-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                                          {idx + 1}
                                        </span>
                                        <strong className="text-purple-950 font-bold text-sm">
                                          {highlightClinicalTerms(String(item.medicationDisplay || "Medication"))}
                                        </strong>
                                      </div>
                                      <div className="text-slate-600 text-[11px] pl-6 flex flex-wrap gap-2">
                                        {item.doseValue && (
                                          <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shadow-2xs">
                                            Dose: <strong>{String(item.doseValue)} {String(item.doseUnit || "")}</strong>
                                          </span>
                                        )}
                                        {item.route && (
                                          <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shadow-2xs">
                                            Route: <strong>{String(item.route)}</strong>
                                          </span>
                                        )}
                                        {item.frequency && (
                                          <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shadow-2xs">
                                            Freq: <strong>{String(item.frequency)}</strong>
                                          </span>
                                        )}
                                        {item.duration && (
                                          <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shadow-2xs">
                                            Duration: <strong>{String(item.duration)}</strong>
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    {item.catalogCode && (
                                      <span className="font-mono text-[10px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded self-start sm:self-center">
                                        {String(item.catalogCode)}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div>
                                <div className="font-bold text-purple-900 text-sm">
                                  {highlightClinicalTerms(String(content.medicationDisplay || "Prescription Order"))}
                                </div>
                                <div className="text-slate-600 text-xs mt-1.5 flex flex-wrap gap-2">
                                  {content.doseValue && (
                                    <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shadow-2xs">
                                      Dose: <strong>{String(content.doseValue)} {String(content.doseUnit || "")}</strong>
                                    </span>
                                  )}
                                  {content.route && (
                                    <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shadow-2xs">
                                      Route: <strong>{String(content.route)}</strong>
                                    </span>
                                  )}
                                  {content.frequency && (
                                    <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shadow-2xs">
                                      Freq: <strong>{String(content.frequency)}</strong>
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* 9. ORDERS & REFERRALS */}
                        {["LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER", "REFERRAL"].includes(entry.type) && (
                          <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200/80 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-blue-950 text-sm">
                                {highlightClinicalTerms(String(content.requestedItem || content.orderKind || entry.type.replace(/_/g, " ")))}
                              </span>
                              {Boolean(content.priority) && (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                                    String(content.priority).toUpperCase() === "STAT"
                                      ? "bg-rose-100 text-rose-700 border border-rose-200"
                                      : "bg-blue-100 text-blue-700"
                                  }`}
                                >
                                  {String(content.priority)}
                                </span>
                              )}
                            </div>
                            {Boolean(content.indication) && (
                              <div className="text-xs text-slate-600">
                                <strong className="text-slate-700">Indication:</strong>{" "}
                                {highlightClinicalTerms(String(content.indication))}
                              </div>
                            )}
                            {Boolean(content.catalogCode) && (
                              <div className="text-[11px] font-mono text-slate-500">
                                Code: {String(content.catalogCode)}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 10. VITALS */}
                        {entry.type === "VITALS" && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                            {Array.isArray(content.measurements) && content.measurements.length > 0 ? (
                              content.measurements.map((m: any, idx: number) => (
                                <div key={idx} className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs">
                                  <span className="text-slate-400 text-[10px] uppercase font-bold block tracking-wider">
                                    {String(m.measurementType || "Vital").replace(/_/g, " ")}
                                  </span>
                                  <span className="font-bold text-slate-900 text-base">{String(m.numericValue)}</span>{" "}
                                  <span className="text-[11px] text-slate-500 font-medium">{String(m.unit || "")}</span>
                                </div>
                              ))
                            ) : (
                              <>
                                {Boolean(content.systolic) && (
                                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs">
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block tracking-wider">Blood Pressure</span>
                                    <span className="font-bold text-slate-900 text-base">{String(content.systolic)}/{String(content.diastolic || "")}</span>{" "}
                                    <span className="text-[11px] text-slate-500 font-medium">mmHg</span>
                                  </div>
                                )}
                                {Boolean(content.heartRate || content.pulse) && (
                                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs">
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block tracking-wider">Heart Rate</span>
                                    <span className="font-bold text-slate-900 text-base">{String(content.heartRate || content.pulse)}</span>{" "}
                                    <span className="text-[11px] text-slate-500 font-medium">bpm</span>
                                  </div>
                                )}
                                {Boolean(content.spo2 || content.spO2) && (
                                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs">
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block tracking-wider">Oxygen Sat (SpO2)</span>
                                    <span className="font-bold text-slate-900 text-base">{String(content.spo2 || content.spO2)}</span>{" "}
                                    <span className="text-[11px] text-slate-500 font-medium">%</span>
                                  </div>
                                )}
                                {Boolean(content.temperature) && (
                                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs">
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block tracking-wider">Temperature</span>
                                    <span className="font-bold text-slate-900 text-base">{String(content.temperature)}</span>{" "}
                                    <span className="text-[11px] text-slate-500 font-medium">°C</span>
                                  </div>
                                )}
                                {Boolean(content.respiratoryRate) && (
                                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs">
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block tracking-wider">Resp Rate</span>
                                    <span className="font-bold text-slate-900 text-base">{String(content.respiratoryRate)}</span>{" "}
                                    <span className="text-[11px] text-slate-500 font-medium">/min</span>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        {/* 11. MEDICATION_ADMINISTRATION */}
                        {entry.type === "MEDICATION_ADMINISTRATION" && (
                          <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200/70 space-y-1">
                            <div className="font-bold text-emerald-950 text-sm">
                              {highlightClinicalTerms(String(content.medicationDisplay || "Administered Medication"))}
                            </div>
                            <div className="text-slate-600 text-xs">
                              Administered: <strong>{String(content.doseValue || "")} {String(content.doseUnit || "")}</strong> via <strong>{String(content.route || "specified route")}</strong>
                              {content.administeredAt && ` at ${formatDateTime(String(content.administeredAt))}`}
                            </div>
                          </div>
                        )}

                        {/* 12. NURSING_NOTE */}
                        {entry.type === "NURSING_NOTE" && (
                          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200">
                            <ClinicalSectionRow label="Nursing Progress Note" badgeColor="purple">
                              <ClinicalFormattedText text={String(content.note || content.message || "")} />
                            </ClinicalSectionRow>
                          </div>
                        )}

                        {/* 13. FLUID_IO */}
                        {entry.type === "FLUID_IO" && (
                          <div className="bg-cyan-50/50 p-4 rounded-xl border border-cyan-200/70 flex items-center justify-between">
                            <div>
                              <strong className="text-cyan-950">{String(content.category || content.type || "Fluid I/O")}:</strong>{" "}
                              <span className="text-slate-800 font-bold text-sm">{String(content.amount || content.volume || 0)} {String(content.unit || "ml")}</span>
                            </div>
                            {Boolean(content.notes) && <span className="text-xs text-slate-500">({String(content.notes)})</span>}
                          </div>
                        )}

                        {/* 14. INCIDENT & HANDOVER */}
                        {["INCIDENT", "HANDOVER"].includes(entry.type) && (
                          <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-200/70 space-y-1.5">
                            <div className="font-bold text-rose-950 text-xs uppercase tracking-wide">
                              {String(content.incidentType || content.type || entry.type)}
                            </div>
                            <ClinicalFormattedText text={String(content.description || content.summary || "")} />
                          </div>
                        )}

                        {/* 15. DISCHARGE */}
                        {entry.type === "DISCHARGE" && (
                          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 space-y-3 divide-y divide-slate-200/60">
                            {Boolean(content.clinicalCourseSummary || content.summary) && (
                              <ClinicalSectionRow label="Hospital Course Summary" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.clinicalCourseSummary || content.summary)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.dischargeDiagnosis) && (
                              <ClinicalSectionRow label="Discharge Diagnosis" badgeColor="teal">
                                <ClinicalFormattedText text={String(content.dischargeDiagnosis)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.dischargeDisposition) && (
                              <ClinicalSectionRow label="Disposition" badgeColor="slate">
                                <div className="text-xs font-semibold text-slate-800">
                                  {String(content.dischargeDisposition)}
                                </div>
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.dischargeInstructions) && (
                              <ClinicalSectionRow label="Discharge Instructions" badgeColor="emerald">
                                <ClinicalFormattedText text={String(content.dischargeInstructions)} ordered />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {/* 16. FLAG_FOR_DOCTOR */}
                        {entry.type === "FLAG_FOR_DOCTOR" && (
                          <div className="bg-amber-50/90 p-4 rounded-xl border border-amber-200 text-amber-900 space-y-1">
                            <span className="font-bold uppercase tracking-wider text-[10px] bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                              Clinical Alert Flag
                            </span>
                            <div className="pt-1">
                              <ClinicalFormattedText text={String(content.message || content.reason || content.note || "Alert")} />
                            </div>
                          </div>
                        )}

                        {/* 17. Universal Fallback */}
                        {!([
                          "CONSULTATION", "FINDINGS", "DIAGNOSIS", "DIFFERENTIAL", "TREATMENT_PLAN",
                          "FOLLOW_UP", "SOAP_NOTE", "PRESCRIPTION", "LAB_ORDER", "IMAGING_ORDER",
                          "PROCEDURE_ORDER", "REFERRAL", "VITALS", "MEDICATION_ADMINISTRATION",
                          "NURSING_NOTE", "FLUID_IO", "INCIDENT", "HANDOVER", "DISCHARGE", "FLAG_FOR_DOCTOR"
                        ].includes(entry.type)) && (
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-700 space-y-1">
                            {Object.entries(content).map(([k, v]) => (
                              <div key={k}>
                                <strong className="capitalize text-slate-800">{k.replace(/([A-Z])/g, " $1")}:</strong>{" "}
                                <span>{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                              </div>
                            ))}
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

      {/* Modal: Start New Visit */}
      {isNewEncounterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0b1c30]">Start Clinical Visit</h3>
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
                  {isCreatingEncounter ? "Initializing..." : "Create Visit"}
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

"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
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
  PageResponse,
} from "@/lib/api/clinicalApi";
import ClinicalAppShell from "./ClinicalAppShell";
import PatientWorkspaceTabBar from "./PatientWorkspaceTabBar";
import { clinicalCache, cacheKeys } from "@/lib/api/cache";
import { usePatientWorkspace } from "./PatientWorkspaceContext";
import {
  parseEntryContent,
  ClinicalFormattedText,
  ClinicalSectionRow,
  highlightClinicalTerms,
} from "./ClinicalTextFormatter";
import VitalsTrendChart from "./VitalsTrendChart";

interface PatientOverviewProps {
  patientId: string | number;
}

export default function PatientOverview({ patientId }: PatientOverviewProps) {
  const workspace = usePatientWorkspace();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Cache lookups
  const cachedPatient = clinicalCache.get<PatientDto>(cacheKeys.patient(patientId));
  const cachedEncounters = clinicalCache.get<PageResponse<EncounterDto>>(cacheKeys.encounters(patientId));

  // Patient Demographics State
  const [localPatient, setLocalPatient] = useState<PatientDto | null>(() => cachedPatient || null);
  const [isLoadingPatient, setIsLoadingPatient] = useState<boolean>(() => !cachedPatient);
  const [patientError, setPatientError] = useState<string | null>(null);

  // Encounter History State
  const [localEncounters, setLocalEncounters] = useState<EncounterDto[]>(() => cachedEncounters?.items || []);
  const initialEncId = workspace?.selectedEncounterId || cachedEncounters?.items?.[0]?.encounterId || null;
  const [localSelectedEncounterId, setLocalSelectedEncounterId] = useState<string | null>(() => initialEncId);
  const [isLoadingEncounters, setIsLoadingEncounters] = useState<boolean>(() => !cachedEncounters);
  const [encountersError, setEncountersError] = useState<string | null>(null);

  const selectedEncounterId = workspace ? workspace.selectedEncounterId : localSelectedEncounterId;
  const setSelectedEncounterId = workspace ? workspace.setSelectedEncounterId : setLocalSelectedEncounterId;
  const encounters = workspace ? workspace.encounters : localEncounters;
  const patient = workspace ? workspace.patient : localPatient;

  const setPatient = (p: PatientDto | null) => {
    setLocalPatient(p);
  };
  const setEncounters = (updater: EncounterDto[] | ((prev: EncounterDto[]) => EncounterDto[])) => {
    setLocalEncounters(updater);
  };

  // Selected Encounter Details
  const cachedTimeline = initialEncId ? clinicalCache.get<PageResponse<ClinicalEntryDto>>(cacheKeys.timeline(initialEncId)) : undefined;
  const cachedFlags = initialEncId ? clinicalCache.get<ClinicalEntryDto[]>(cacheKeys.flags(initialEncId)) : undefined;
  const [timelineEntries, setTimelineEntries] = useState<ClinicalEntryDto[]>(() => cachedTimeline?.items || []);
  const [flags, setFlags] = useState<ClinicalEntryDto[]>(() => cachedFlags || []);
  const [flagResponses, setFlagResponses] = useState<Record<string, ClinicalEntryDto[]>>({});
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(() => initialEncId ? (!cachedTimeline && !cachedFlags) : false);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  // Filter State (simple plain text link filters)
  const [timelineFilter, setTimelineFilter] = useState<string>("ALL");

  // Create Encounter Modal State
  const [isNewEncounterModalOpen, setIsNewEncounterModalOpen] = useState<boolean>(false);
  const [newEncounterDepartment, setNewEncounterDepartment] = useState<string>("Inpatient Ward");
  const [newEncounterReason, setNewEncounterReason] = useState<string>("Bedside Evaluation");
  const [isCreatingEncounter, setIsCreatingEncounter] = useState<boolean>(false);
  const [createEncounterError, setCreateEncounterError] = useState<string | null>(null);

  // Doctor Flag Response Modal State
  const [respondingToFlag, setRespondingToFlag] = useState<ClinicalEntryDto | null>(null);
  const [flagResponseText, setFlagResponseText] = useState<string>("");
  const [flagResponsePlan, setFlagResponsePlan] = useState<string>("");
  const [isSubmittingResponse, setIsSubmittingResponse] = useState<boolean>(false);
  const [responseError, setResponseError] = useState<string | null>(null);

  // Auth Initialization
  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  // 1. Fetch Patient Demographics
  const loadPatient = useCallback(async (force = false) => {
    if (!clinicalCache.get(cacheKeys.patient(patientId)) || force) {
      setIsLoadingPatient(true);
    }
    setPatientError(null);
    try {
      const p = await getPatientById(patientId, force);
      setPatient(p);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load patient demographics";
      setPatientError(msg);
    } finally {
      setIsLoadingPatient(false);
    }
  }, [patientId]);

  // 2. Fetch Encounters
  const loadEncounters = useCallback(async (force = false) => {
    if (!clinicalCache.get(cacheKeys.encounters(patientId)) || force) {
      setIsLoadingEncounters(true);
    }
    setEncountersError(null);
    try {
      const res = await getPatientEncounters(patientId, 0, 50, force);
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

  useEffect(() => {
    loadPatient();
    loadEncounters();
  }, [loadPatient, loadEncounters]);

  // 3. Fetch Timeline & Flags for Selected Encounter
  const loadTimelineAndFlags = useCallback(async (encounterId: string, force = false) => {
    if (!clinicalCache.get(cacheKeys.timeline(encounterId)) || force) {
      setIsLoadingTimeline(true);
    }
    setTimelineError(null);
    try {
      const [timelineRes, flagsRes] = await Promise.all([
        getEncounterTimeline(encounterId, 0, 100, force),
        getEncounterFlags(encounterId, force),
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

      await loadTimelineAndFlags(selectedEncounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record doctor response";
      setResponseError(msg);
    } finally {
      setIsSubmittingResponse(false);
    }
  };

  // Helper formatting functions
  const formatBloodGroup = (bg: string | undefined): string => {
    if (!bg) return "UNKNOWN";
    return bg
      .replace("_POSITIVE", "+")
      .replace("_NEGATIVE", "-")
      .replace("_POS", "+")
      .replace("_NEG", "-")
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

  const displayMrn = patient?.patientId || (patient ? `#${patient.id}` : `PT-2026-${patientId}`);
  const formattedBloodGroup = formatBloodGroup(patient?.bloodGroup);
  const isBloodGroupUnknown = !patient?.bloodGroup || formattedBloodGroup.toUpperCase() === "UNKNOWN";

  return (
    <div className="space-y-3 font-sans text-[13px] text-[#111827]">
      {/* 3. Clinical Visits: Small Plain Table (No badges, No refresh button, No visits count chip) */}
      <section
        aria-label="Clinical Visits"
        className="bg-white border border-[#D1D5DB] rounded-[3px]"
      >
          <div className="px-3 py-1.5 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-[13px] font-bold text-[#111827]">Clinical Visits</h2>
            <button
              onClick={() => setIsNewEncounterModalOpen(true)}
              className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium px-2.5 py-1 rounded-[3px] transition-colors"
            >
              Start New Visit
            </button>
          </div>

          {isLoadingEncounters ? (
            <div className="p-3 text-[13px] text-[#6B7280]">Loading clinical visits...</div>
          ) : encountersError ? (
            <div className="p-3 text-[13px] text-[#DC2626] flex items-center justify-between">
              <span>{encountersError}</span>
              <button
                onClick={() => loadEncounters(true)}
                className="underline text-[12px] text-[#2563EB]"
              >
                Retry
              </button>
            </div>
          ) : encounters.length === 0 ? (
            <div className="p-3 text-[13px] text-[#6B7280]">No clinical visits recorded.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold text-[#6B7280]">
                    <th className="py-1 px-3">Visit Number</th>
                    <th className="py-1 px-3">Date & Time</th>
                    <th className="py-1 px-3">Doctor / Staff ID</th>
                    <th className="py-1 px-3">Reason / Department</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {encounters.map((enc, idx) => {
                    const isSelected = enc.encounterId === selectedEncounterId;
                    const isLatest = idx === 0;
                    const visitNum = encounters.length - idx;
                    const staffId = enc.createdBy?.staffId || "DOC-2026-0001";
                    const reason = (enc.externalReferences?.reason as string) || "Bedside Evaluation";

                    return (
                      <tr
                        key={enc.encounterId}
                        onClick={() => setSelectedEncounterId(enc.encounterId)}
                        className={`cursor-pointer hover:bg-[#F9FAFB] transition-colors ${
                          isSelected ? "bg-[#EFF6FF] font-medium" : ""
                        }`}
                      >
                        <td className="py-1.5 px-3">
                          <span className={isSelected ? "text-[#2563EB] font-semibold" : "text-[#111827]"}>
                            Visit #{visitNum}
                          </span>
                          {isLatest && (
                            <span className="ml-1.5 font-bold text-[#111827] text-[11px]">
                              [Latest]
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-3 font-mono text-[12px] text-[#374151]">
                          {formatDateTime(enc.createdAt)}
                        </td>
                        <td className="py-1.5 px-3 text-[#374151]">
                          {staffId}
                        </td>
                        <td className="py-1.5 px-3 text-[#4B5563]">
                          {reason}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 4. Summary Blocks: Single Panel Divided into Four Columns with Thin Rules */}
        {selectedEncounterId && (
          <section
            aria-label="Visit Summary"
            className="bg-white border border-[#D1D5DB] rounded-[3px] p-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB] gap-y-3 md:gap-y-0">
              {/* Column 1: Active Diagnoses */}
              <div className="md:pr-3">
                <h3 className="text-[12px] font-bold text-[#374151] border-b border-[#E5E7EB] pb-1 mb-2">
                  Active Diagnoses
                </h3>
                {diagnosesEntries.length > 0 ? (
                  <ul className="space-y-1">
                    {diagnosesEntries.slice(0, 4).map((d) => {
                      const contentObj = parseEntryContent(d.content);
                      const title = String(
                        contentObj.diagnosis ||
                          contentObj.primaryDiagnosis ||
                          contentObj.condition ||
                          contentObj.chiefComplaint ||
                          "Acute Finding"
                      );
                      return (
                        <li key={d.entryId} className="text-[13px] text-[#111827] leading-tight">
                          {title}
                        </li>
                      );
                    })}
                  </ul>
                ) : patient?.admittingDiagnosis ? (
                  <p className="text-[13px] text-[#111827] leading-tight">
                    {patient.admittingDiagnosis}
                  </p>
                ) : (
                  <p className="text-[13px] text-[#6B7280]">No active diagnoses.</p>
                )}
              </div>

              {/* Column 2: Latest Vitals */}
              <div className="md:px-3 pt-3 md:pt-0">
                <h3 className="text-[12px] font-bold text-[#374151] border-b border-[#E5E7EB] pb-1 mb-2">
                  Latest Vitals
                </h3>
                {latestVitals ? (
                  <div className="text-[13px] text-[#111827] space-y-0.5">
                    {(() => {
                      const content = parseEntryContent(latestVitals.content);
                      let bp = content.bloodPressure || (content.systolic ? `${content.systolic}/${content.diastolic} mmHg` : null);
                      let hr = content.heartRate || content.pulse;
                      let spo2 = content.spo2 || content.spO2;
                      let temp = content.temperature;
                      let rr = content.respiratoryRate || content.respRate;

                      if (Array.isArray(content.measurements)) {
                        for (const m of content.measurements) {
                          const t = String(m.measurementType || "").toLowerCase();
                          if (t.includes("systolic") || t.includes("diastolic")) bp = content.bloodPressure || `${m.numericValue} mmHg`;
                          else if (t.includes("heart") || t.includes("pulse")) hr = m.numericValue;
                          else if (t.includes("spo2") || t.includes("oxygen")) spo2 = m.numericValue;
                          else if (t.includes("temp")) temp = m.numericValue;
                          else if (t.includes("resp")) rr = m.numericValue;
                        }
                      }
                      return (
                        <>
                          {bp && <div>BP: {String(bp)}</div>}
                          {hr && <div>Pulse: {String(hr)} bpm</div>}
                          {spo2 && <div>SpO2: {String(spo2)}%</div>}
                          {temp && <div>Temp: {String(temp)} °C</div>}
                          {rr && <div>RR: {String(rr)} /min</div>}
                          {!bp && !hr && !spo2 && !temp && !rr && (
                            <div className="text-[#6B7280]">Vitals recorded ({formatDateTime(latestVitals.recordedAt)})</div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#6B7280]">No vitals recorded.</p>
                )}
              </div>

              {/* Column 3: Active Orders */}
              <div className="md:px-3 pt-3 md:pt-0">
                <h3 className="text-[12px] font-bold text-[#374151] border-b border-[#E5E7EB] pb-1 mb-2">
                  Active Orders
                </h3>
                {prescriptionEntries.length > 0 ? (
                  <ul className="space-y-1">
                    {prescriptionEntries.slice(0, 4).map((p) => {
                      const content = parseEntryContent(p.content);
                      const item0 = Array.isArray(content.items) && content.items.length > 0 ? content.items[0] : null;
                      const title = String(
                        content.medicationDisplay ||
                          item0?.medicationDisplay ||
                          content.requestedItem ||
                          content.orderType ||
                          content.testName ||
                          p.type
                      );
                      return (
                        <li key={p.entryId} className="text-[13px] text-[#111827] truncate">
                          {title}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-[13px] text-[#6B7280]">No active orders.</p>
                )}
              </div>

              {/* Column 4: Urgent Flags */}
              <div className="md:pl-3 pt-3 md:pt-0">
                <h3 className="text-[12px] font-bold text-[#374151] border-b border-[#E5E7EB] pb-1 mb-2">
                  Urgent Flags
                </h3>
                {flags.length > 0 ? (
                  <div className="space-y-1.5">
                    {flags.map((flag) => {
                      const content = parseEntryContent(flag.content);
                      const msg = String(content.message || content.note || "Clinical alert requires doctor review");
                      return (
                        <div key={flag.entryId} className="text-[13px] text-[#DC2626]">
                          <span className="font-semibold">{msg}</span>
                          {isDoctor && (
                            <button
                              onClick={() => {
                                setRespondingToFlag(flag);
                                setFlagResponseText("");
                                setFlagResponsePlan("");
                                setResponseError(null);
                              }}
                              className="ml-2 text-[12px] text-[#2563EB] hover:underline"
                            >
                              Respond
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#6B7280]">No urgent flags.</p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Bedside Physiological Telemetry & Vitals Trend Graph */}
        {selectedEncounterId && (
          <VitalsTrendChart timelineEntries={timelineEntries} variant="compact" />
        )}

        {/* 5. Clinical Entry Stream: Plain Table-like List (No Subtitle, Text Link Filters, No Bordered Chips) */}
        {selectedEncounterId && (
          <section
            aria-label="Clinical Entry Stream"
            className="bg-white border border-[#D1D5DB] rounded-[3px]"
          >
            {/* Header & Plain Text Link Filters */}
            <div className="px-3 py-2 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-bold text-[#111827]">Clinical Entry Stream</h2>

              {/* Simple row of text links, not pill buttons */}
              <div className="flex items-center gap-3 text-[12px]">
                <span className="text-[#6B7280]">Filter:</span>
                {[
                  { id: "ALL", label: "All" },
                  { id: "DOCTOR", label: "Doctor" },
                  { id: "NURSE", label: "Nurse" },
                  { id: "VITALS", label: "Vitals" },
                  { id: "ORDERS", label: "Orders" },
                  { id: "FLAGS", label: "Flags" },
                ].map((f, i, arr) => (
                  <React.Fragment key={f.id}>
                    <button
                      onClick={() => setTimelineFilter(f.id)}
                      className={`cursor-pointer transition-colors ${
                        timelineFilter === f.id
                          ? "text-[#2563EB] font-bold underline"
                          : "text-[#4B5563] hover:text-[#111827]"
                      }`}
                    >
                      {f.label}
                    </button>
                    {i < arr.length - 1 && <span className="text-[#D1D5DB]">|</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Content stream table list */}
            {isLoadingTimeline ? (
              <div className="p-3 text-[13px] text-[#6B7280]">Loading clinical entries...</div>
            ) : timelineError ? (
              <div className="p-3 text-[13px] text-[#DC2626]">{timelineError}</div>
            ) : filteredTimeline.length === 0 ? (
              <div className="p-4 text-[13px] text-[#6B7280] text-center">
                No clinical entries recorded for this filter.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB]">
                {/* Table Header Row */}
                <div className="hidden sm:grid sm:grid-cols-[140px_160px_130px_1fr] px-3 py-1.5 bg-[#F9FAFB] text-[11px] font-semibold text-[#6B7280] border-b border-[#E5E7EB]">
                  <div>Time</div>
                  <div>Author</div>
                  <div>Type</div>
                  <div>Content</div>
                </div>

                {filteredTimeline.map((entry) => {
                  const content = parseEntryContent(entry.content);
                  const staffDisplay = entry.author?.staffId
                    ? `${entry.author.staffId} (${entry.author?.role || "Staff"})`
                    : entry.author?.role || "Clinician";

                  return (
                    <div
                      key={entry.entryId}
                      className="px-3 py-2.5 sm:grid sm:grid-cols-[140px_160px_130px_1fr] gap-2 items-start hover:bg-[#F9FAFB] transition-colors"
                    >
                      {/* Column 1: Time in Monospace */}
                      <div className="font-mono text-[12px] text-[#4B5563]">
                        {formatDateTime(entry.recordedAt)}
                      </div>

                      {/* Column 2: Author */}
                      <div className="text-[12px] text-[#374151]">
                        {staffDisplay}
                      </div>

                      {/* Column 3: Type (Plain bold text, not a bordered chip) */}
                      <div>
                        <strong className="text-[12px] font-bold text-[#111827] uppercase">
                          {entry.type}
                        </strong>
                      </div>

                      {/* Column 4: Content (Formatted text, no highlight chips, bold for emphasis) */}
                      <div className="text-[13px] text-[#374151] space-y-1.5">
                        {entry.type === "CONSULTATION" && (
                          <div className="space-y-1">
                            {Boolean(content.chiefComplaint) && (
                              <ClinicalSectionRow label="Chief Complaint">
                                <ClinicalFormattedText text={String(content.chiefComplaint)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.historyOfPresentIllness) && (
                              <ClinicalSectionRow label="History of Present Illness (HPI)">
                                <ClinicalFormattedText text={String(content.historyOfPresentIllness)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.relevantHistory) && (
                              <ClinicalSectionRow label="Relevant Medical History">
                                <ClinicalFormattedText text={String(content.relevantHistory)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.reason && !content.chiefComplaint) && (
                              <ClinicalSectionRow label="Reason">
                                <ClinicalFormattedText text={String(content.reason)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.response) && (
                              <ClinicalSectionRow label="Response">
                                <ClinicalFormattedText text={String(content.response)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.note) && (
                              <ClinicalSectionRow label="Notes">
                                <ClinicalFormattedText text={String(content.note)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {entry.type === "FINDINGS" && (
                          <div className="space-y-1">
                            {Boolean(content.clinicalFindings || content.physicalExam) && (
                              <ClinicalSectionRow label="Examination Findings">
                                <ClinicalFormattedText text={String(content.clinicalFindings || content.physicalExam)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.examinationNotes) && (
                              <ClinicalSectionRow label="Observations">
                                <ClinicalFormattedText text={String(content.examinationNotes)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {entry.type === "DIAGNOSIS" && (
                          <div className="space-y-1">
                            <ClinicalSectionRow label="Primary Diagnosis">
                              <ClinicalFormattedText
                                text={String(content.diagnosis || content.primaryDiagnosis || content.chiefComplaint || "Clinical Diagnosis")}
                              />
                            </ClinicalSectionRow>
                            {Boolean(content.clinicalReasoning) && (
                              <ClinicalSectionRow label="Reasoning">
                                <ClinicalFormattedText text={String(content.clinicalReasoning)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {entry.type === "PRESCRIPTION" && (
                          <div>
                            {Array.isArray(content.items) && content.items.length > 0 ? (
                              <ul className="space-y-1">
                                {content.items.map((item: any, i: number) => (
                                  <li key={i}>
                                    <strong>{item.medicationDisplay}</strong> — {item.doseValue} {item.doseUnit}, {item.route}, {item.frequency || "daily"} ({item.duration || "7 days"})
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <div>
                                <strong>{String(content.medicationDisplay || "Medication")}</strong>
                                {content.doseValue && ` — ${content.doseValue} ${content.doseUnit}`}
                              </div>
                            )}
                          </div>
                        )}

                        {entry.type === "SOAP_NOTE" && (
                          <div className="space-y-1">
                            {Boolean(content.subjective) && (
                              <ClinicalSectionRow label="Subjective (S)">
                                <ClinicalFormattedText text={String(content.subjective)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.objective) && (
                              <ClinicalSectionRow label="Objective (O)">
                                <ClinicalFormattedText text={String(content.objective)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.assessment) && (
                              <ClinicalSectionRow label="Assessment (A)">
                                <ClinicalFormattedText text={String(content.assessment)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.plan) && (
                              <ClinicalSectionRow label="Plan (P)">
                                <ClinicalFormattedText text={String(content.plan)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {entry.type === "FLAG_FOR_DOCTOR" && (
                          <div className="text-[#DC2626]">
                            <p className="font-semibold">{String(content.message || content.note || "Nurse flag")}</p>
                            {flagResponses[entry.entryId]?.length > 0 && (
                              <div className="mt-1 pl-3 border-l-2 border-[#2563EB] text-[#111827]">
                                <span className="font-semibold">Doctor Response: </span>
                                <span>{String(parseEntryContent(flagResponses[entry.entryId][0].content).response || "Evaluated")}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {entry.type === "DIFFERENTIAL" && (
                          <div className="space-y-1">
                            {content.diagnoses && (
                              <div>
                                <div className="text-[12px] font-bold text-[#111827] uppercase tracking-normal mb-0.5">
                                  Differential Diagnoses
                                </div>
                                {Array.isArray(content.diagnoses) ? (
                                  <ul className="space-y-0.5 text-[13px]">
                                    {content.diagnoses.map((diag: any, idx: number) => {
                                      const cleaned = String(diag).replace(/^[-•*]\s*/, "").trim();
                                      return (
                                        <li key={idx} className="flex items-start gap-1.5">
                                          <span className="text-[#6B7280] font-mono select-none">•</span>
                                          <span className="font-medium text-[#111827]">{highlightClinicalTerms(cleaned)}</span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                ) : (
                                  <ClinicalFormattedText text={String(content.diagnoses)} />
                                )}
                              </div>
                            )}
                            {Boolean(content.reasoning) && (
                              <ClinicalSectionRow label="Clinical Reasoning">
                                <ClinicalFormattedText text={String(content.reasoning)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {entry.type === "TREATMENT_PLAN" && (
                          <div className="space-y-1">
                            {Boolean(content.plan) && (
                              <ClinicalSectionRow label="Management & Interventions Plan">
                                <ClinicalFormattedText text={String(content.plan)} ordered />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.instructions) && (
                              <ClinicalSectionRow label="Nursing & Bedside Instructions">
                                <ClinicalFormattedText text={String(content.instructions)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {entry.type === "FOLLOW_UP" && (
                          <div className="space-y-1">
                            {Boolean(content.interval) && (
                              <ClinicalSectionRow label="Re-Evaluation Interval">
                                <ClinicalFormattedText text={String(content.interval)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.instructions) && (
                              <ClinicalSectionRow label="Follow-Up Orders & Precautions">
                                <ClinicalFormattedText text={String(content.instructions)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.precautions) && (
                              <ClinicalSectionRow label="Specific Precautions">
                                <ClinicalFormattedText text={String(content.precautions)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.followUpDate) && (
                              <div className="text-[12px] text-[#4B5563]">
                                <strong>Scheduled Date: </strong>
                                <span className="font-mono">{formatDateTime(String(content.followUpDate))}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {entry.type === "DISCHARGE" && (
                          <div className="space-y-1">
                            {Boolean(content.dischargeDiagnosis) && (
                              <ClinicalSectionRow label="Primary Discharge Diagnosis">
                                <ClinicalFormattedText text={String(content.dischargeDiagnosis)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.clinicalCourseSummary) && (
                              <ClinicalSectionRow label="Summary of Clinical Course">
                                <ClinicalFormattedText text={String(content.clinicalCourseSummary)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.dischargeMedications) && (
                              <ClinicalSectionRow label="Discharge Medications">
                                <ClinicalFormattedText text={String(content.dischargeMedications)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.patientInstructions) && (
                              <ClinicalSectionRow label="Patient Home Care Instructions">
                                <ClinicalFormattedText text={String(content.patientInstructions)} />
                              </ClinicalSectionRow>
                            )}
                            {Boolean(content.warningSigns) && (
                              <div className="p-2 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626]">
                                <strong className="block text-[12px] uppercase">Warning Signs / Red Flags:</strong>
                                <ClinicalFormattedText text={String(content.warningSigns)} />
                              </div>
                            )}
                            {Boolean(content.followUpPlan) && (
                              <ClinicalSectionRow label="Follow-Up Plan">
                                <ClinicalFormattedText text={String(content.followUpPlan)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {["LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER"].includes(entry.type) && (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#111827] text-[13px]">
                                {String(content.requestedItem || "Diagnostic Requisition")}
                              </span>
                              {content.priority && (
                                <span
                                  className={`font-mono text-[11px] font-bold ${
                                    ["STAT", "URGENT", "EMERGENT"].includes(String(content.priority).toUpperCase())
                                      ? "text-[#DC2626]"
                                      : "text-[#4B5563]"
                                  }`}
                                >
                                  [{String(content.priority)}]
                                </span>
                              )}
                              {content.catalogCode && (
                                <span className="font-mono text-[11px] text-[#6B7280]">
                                  ({content.catalogCode})
                                </span>
                              )}
                            </div>
                            {Boolean(content.indication) && (
                              <div className="text-[12px] text-[#4B5563]">
                                <span className="font-medium text-[#111827]">Indication: </span>
                                {String(content.indication)}
                              </div>
                            )}
                          </div>
                        )}

                        {entry.type === "VITALS" && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[12px]">
                            {(content.systolicBloodPressure || content.systolic) && (
                              <span>
                                BP: <strong className="text-[#111827]">{content.systolicBloodPressure || content.systolic}/{content.diastolicBloodPressure || content.diastolic}</strong> mmHg
                              </span>
                            )}
                            {content.heartRate && (
                              <span>
                                HR: <strong className="text-[#111827]">{content.heartRate}</strong> bpm
                              </span>
                            )}
                            {content.spo2 && (
                              <span>
                                SpO2: <strong className="text-[#111827]">{content.spo2}%</strong>
                              </span>
                            )}
                            {content.bodyTemperature && (
                              <span>
                                Temp: <strong className="text-[#111827]">{content.bodyTemperature}°C</strong>
                              </span>
                            )}
                            {content.respiratoryRate && (
                              <span>
                                RR: <strong className="text-[#111827]">{content.respiratoryRate}</strong> /min
                              </span>
                            )}
                          </div>
                        )}

                        {entry.type === "MEDICATION_ADMINISTRATION" && (
                          <div className="space-y-0.5">
                            <div>
                              <strong className="text-[#111827]">{String(content.medicationDisplay || "Medication")}</strong>
                              {content.doseValue && ` — ${content.doseValue} ${content.doseUnit || ""}`}
                              {content.route && ` (${content.route})`}
                              {content.status && <span className="font-mono text-[11px] ml-2 text-[#2563EB]">[{content.status}]</span>}
                            </div>
                            {content.notes && <div className="text-[12px] text-[#6B7280]">{String(content.notes)}</div>}
                          </div>
                        )}

                        {entry.type === "NURSING_NOTE" && (
                          <div className="text-[13px] text-[#374151]">
                            <ClinicalFormattedText text={String(content.note || content.text || "")} />
                          </div>
                        )}

                        {entry.type === "FLUID_IO" && (
                          <div className="font-mono text-[12px]">
                            <strong>{String(content.fluidType || "Fluid")}</strong>: {content.amountMl} mL ({content.route || "IV"})
                            {content.notes && <span className="ml-2 font-sans text-[#6B7280]">{String(content.notes)}</span>}
                          </div>
                        )}

                        {entry.type === "INCIDENT" && (
                          <div className="p-2 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] space-y-0.5">
                            <strong>[{String(content.severity || "INCIDENT")}]: {String(content.incidentType || "Safety Event")}</strong>
                            <p>{String(content.description)}</p>
                          </div>
                        )}

                        {entry.type === "HANDOVER" && (
                          <div className="space-y-1">
                            <ClinicalSectionRow label="Shift Summary">
                              <ClinicalFormattedText text={String(content.summary || "")} />
                            </ClinicalSectionRow>
                            {content.concerns && (
                              <ClinicalSectionRow label="Concerns">
                                <ClinicalFormattedText text={String(content.concerns)} />
                              </ClinicalSectionRow>
                            )}
                            {content.pendingActions && (
                              <ClinicalSectionRow label="Pending Actions">
                                <ClinicalFormattedText text={String(content.pendingActions)} />
                              </ClinicalSectionRow>
                            )}
                          </div>
                        )}

                        {![
                          "CONSULTATION",
                          "FINDINGS",
                          "DIAGNOSIS",
                          "PRESCRIPTION",
                          "SOAP_NOTE",
                          "FLAG_FOR_DOCTOR",
                          "DIFFERENTIAL",
                          "TREATMENT_PLAN",
                          "FOLLOW_UP",
                          "DISCHARGE",
                          "LAB_ORDER",
                          "IMAGING_ORDER",
                          "PROCEDURE_ORDER",
                          "VITALS",
                          "MEDICATION_ADMINISTRATION",
                          "NURSING_NOTE",
                          "FLUID_IO",
                          "INCIDENT",
                          "HANDOVER",
                        ].includes(entry.type) && (
                          <div className="text-[13px] text-[#374151] space-y-1">
                            {typeof content.text === "string" ? (
                              <ClinicalFormattedText text={content.text} />
                            ) : typeof content === "object" && content !== null ? (
                              Object.entries(content)
                                .filter(([_, val]) => val !== null && val !== undefined && val !== "")
                                .map(([key, val]) => (
                                  <div key={key} className="text-[12px]">
                                    <strong className="capitalize text-[#111827]">
                                      {key.replace(/([A-Z])/g, " $1")}:{" "}
                                    </strong>
                                    <span className="text-[#374151]">
                                      {Array.isArray(val)
                                        ? val.join(", ")
                                        : typeof val === "object" && val !== null
                                        ? Object.entries(val).map(([k, v]) => `${k}: ${v}`).join("; ")
                                        : String(val)}
                                    </span>
                                  </div>
                                ))
                            ) : (
                              String(content)
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Start New Visit Modal (Plain 3px border, grounded styling) */}
        {isNewEncounterModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] max-w-md w-full p-4 space-y-3">
              <div className="border-b border-[#E5E7EB] pb-2">
                <h3 className="text-[14px] font-bold text-[#111827]">Start New Clinical Visit</h3>
                <p className="text-[12px] text-[#6B7280]">Create an encounter record for point-of-care documentation.</p>
              </div>

              {createEncounterError && (
                <div className="p-2 border border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626] text-[12px] rounded-[3px]">
                  {createEncounterError}
                </div>
              )}

              <form onSubmit={handleCreateEncounter} className="space-y-3 text-[13px]">
                <div>
                  <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                    Department / Ward
                  </label>
                  <input
                    type="text"
                    value={newEncounterDepartment}
                    onChange={(e) => setNewEncounterDepartment(e.target.value)}
                    className="w-full px-2.5 py-1 border border-[#D1D5DB] rounded-[3px] text-[13px] outline-none focus:border-[#2563EB]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                    Reason for Evaluation
                  </label>
                  <input
                    type="text"
                    value={newEncounterReason}
                    onChange={(e) => setNewEncounterReason(e.target.value)}
                    className="w-full px-2.5 py-1 border border-[#D1D5DB] rounded-[3px] text-[13px] outline-none focus:border-[#2563EB]"
                    required
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setIsNewEncounterModalOpen(false)}
                    className="px-3 py-1 border border-[#D1D5DB] text-[#374151] text-[12px] rounded-[3px] hover:bg-[#F3F4F6]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingEncounter}
                    className="px-3 py-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] disabled:opacity-50"
                  >
                    {isCreatingEncounter ? "Creating..." : "Create Visit"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Doctor Flag Response Modal */}
        {respondingToFlag && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] max-w-lg w-full p-4 space-y-3">
              <div className="border-b border-[#E5E7EB] pb-2">
                <h3 className="text-[14px] font-bold text-[#111827]">Respond to Nurse Clinical Flag</h3>
                <p className="text-[12px] text-[#6B7280]">Author clinical instructions and plan in response to nurse alert.</p>
              </div>

              {responseError && (
                <div className="p-2 border border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626] text-[12px] rounded-[3px]">
                  {responseError}
                </div>
              )}

              <form onSubmit={handleSubmitFlagResponse} className="space-y-3 text-[13px]">
                <div>
                  <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                    Doctor Clinical Response / Evaluation
                  </label>
                  <textarea
                    rows={3}
                    value={flagResponseText}
                    onChange={(e) => setFlagResponseText(e.target.value)}
                    placeholder="Document clinical assessment..."
                    className="w-full px-2.5 py-1.5 border border-[#D1D5DB] rounded-[3px] text-[13px] outline-none focus:border-[#2563EB]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                    Action Plan / Orders (Optional)
                  </label>
                  <input
                    type="text"
                    value={flagResponsePlan}
                    onChange={(e) => setFlagResponsePlan(e.target.value)}
                    placeholder="e.g. Bedside ECG ordered, repeat troponin in 3 hrs"
                    className="w-full px-2.5 py-1 border border-[#D1D5DB] rounded-[3px] text-[13px] outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setRespondingToFlag(null)}
                    className="px-3 py-1 border border-[#D1D5DB] text-[#374151] text-[12px] rounded-[3px] hover:bg-[#F3F4F6]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingResponse}
                    className="px-3 py-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] disabled:opacity-50"
                  >
                    {isSubmittingResponse ? "Submitting..." : "Submit Response"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
  );
}

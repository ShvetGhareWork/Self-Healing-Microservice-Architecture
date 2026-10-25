"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { getUserProfile, UserProfile } from "@/lib/auth";
import { getPatientById, PatientDto } from "@/lib/api/patientApi";
import {
  getPatientEncounters,
  createEncounter,
  getEncounterTimeline,
  executeNursingWorkflow,
  EncounterDto,
  ClinicalEntryDto,
  NurseWorkflowRequestPayload,
  VitalsMeasurementPayload,
  getMedicineById,
  searchMedicines,
  MedicineDetail,
} from "@/lib/api/clinicalApi";
import ClinicalAppShell from "./ClinicalAppShell";
import PatientWorkspaceTabBar from "./PatientWorkspaceTabBar";
import { clinicalCache, cacheKeys } from "@/lib/api/cache";
import { PageResponse } from "@/lib/api/clinicalApi";
import { usePatientWorkspace } from "./PatientWorkspaceContext";
import VitalsTrendChart from "./VitalsTrendChart";

interface NurseWorkspaceProps {
  patientId: string | number;
}

export default function NurseWorkspace({ patientId }: NurseWorkspaceProps) {
  const router = useRouter();
  const workspace = usePatientWorkspace();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const cachedPatient = clinicalCache.get<PatientDto>(cacheKeys.patient(patientId));
  const cachedEncounters = clinicalCache.get<PageResponse<EncounterDto>>(cacheKeys.encounters(patientId));
  const initialEncId = workspace?.selectedEncounterId || cachedEncounters?.items?.[0]?.encounterId || null;
  const cachedTimeline = initialEncId ? clinicalCache.get<PageResponse<ClinicalEntryDto>>(cacheKeys.timeline(initialEncId)) : undefined;

  // Patient & Encounter
  const [localPatient, setLocalPatient] = useState<PatientDto | null>(() => cachedPatient || null);
  const [localEncounters, setLocalEncounters] = useState<EncounterDto[]>(() => cachedEncounters?.items || []);
  const [localSelectedEncounterId, setLocalSelectedEncounterId] = useState<string | null>(() => initialEncId);
  const [timelineEntries, setTimelineEntries] = useState<ClinicalEntryDto[]>(() => cachedTimeline?.items || []);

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

  // Loading & Feedback
  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedPatient || !cachedEncounters);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Active Nursing Activity Tab
  const [activeActivityTab, setActiveActivityTab] = useState<
    "VITALS" | "MED_ADMIN" | "NOTE" | "FLUID_IO" | "INCIDENT" | "HANDOVER" | "FLAG"
  >("VITALS");

  // Nursing Stream Filter
  const [streamFilter, setStreamFilter] = useState<string>("ALL");

  // --- 1. Vitals State ---
  const [systolic, setSystolic] = useState<string>("");
  const [diastolic, setDiastolic] = useState<string>("");
  const [heartRate, setHeartRate] = useState<string>("");
  const [spo2, setSpo2] = useState<string>("");
  const [temperature, setTemperature] = useState<string>("");
  const [respRate, setRespRate] = useState<string>("");

  // --- 2. Medication Administration State ---
  const [selectedPrescriptionItemId, setSelectedPrescriptionItemId] = useState<string>("");
  const [medDisplay, setMedDisplay] = useState<string>("");
  const [medDoseValue, setMedDoseValue] = useState<string>("");
  const [medDoseUnit, setMedDoseUnit] = useState<string>("mg");
  const [medRoute, setMedRoute] = useState<string>("ORAL");
  const [selectedMedSafetyInfo, setSelectedMedSafetyInfo] = useState<MedicineDetail | null>(null);
  const [isLoadingSafetyInfo, setIsLoadingSafetyInfo] = useState<boolean>(false);

  // --- 3. Nursing Note State ---
  const [nursingNote, setNursingNote] = useState<string>("");

  // --- 4. Fluid I/O State ---
  const [fluidCategory, setFluidCategory] = useState<string>("INTAKE_ORAL");
  const [fluidAmount, setFluidAmount] = useState<string>("");
  const [fluidUnit, setFluidUnit] = useState<string>("ml");
  const [fluidNotes, setFluidNotes] = useState<string>("");

  // --- 5. Incident State ---
  const [incidentType, setIncidentType] = useState<string>("FALL");
  const [incidentSeverity, setIncidentSeverity] = useState<string>("MINOR");
  const [incidentDescription, setIncidentDescription] = useState<string>("");

  // --- 6. Handover State ---
  const [handoverSummary, setHandoverSummary] = useState<string>("");
  const [handoverConcerns, setHandoverConcerns] = useState<string>("");
  const [handoverPending, setHandoverPending] = useState<string>("");

  // --- 7. Flag for Doctor State ---
  const [flagPriority, setFlagPriority] = useState<string>("ROUTINE");
  const [flagMessage, setFlagMessage] = useState<string>("");
  const [flagRefEntryId, setFlagRefEntryId] = useState<string>("");

  // Session
  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const isNurse = useMemo(() => {
    return profile?.roles?.some((r) => ["NURSE", "DOCTOR", "ADMIN", "ADMINISTRATIVE"].includes(r)) || false;
  }, [profile]);

  const [isCreatingEncounter, setIsCreatingEncounter] = useState<boolean>(false);
  const handleCreateQuickEncounter = async () => {
    setIsCreatingEncounter(true);
    setErrorMessage(null);
    try {
      const newEnc = await createEncounter(patientId, {
        externalReferences: { reason: "Bedside Nursing Station Encounter" },
      });
      setEncounters((prev) => [newEnc, ...prev]);
      setSelectedEncounterId(newEnc.encounterId);
      const timeline = await getEncounterTimeline(newEnc.encounterId, 0, 50);
      setTimelineEntries(timeline.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  // Load patient & encounters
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
        setTimelineEntries(timeline.items || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical workspace data";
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
      setTimelineEntries(timeline.items || []);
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

  // Extract active prescription items from PRESCRIPTION entries
  const activePrescriptionItems = useMemo(() => {
    const rxItems: Array<{
      prescriptionItemId?: string;
      medicationDisplay: string;
      doseValue?: number;
      doseUnit?: string;
      route?: string;
      catalogCode?: string;
      authorStaffId?: string;
    }> = [];

    timelineEntries.forEach((entry) => {
      if (entry.type === "PRESCRIPTION") {
        const content = typeof entry.content === "object" && entry.content !== null ? (entry.content as Record<string, unknown>) : {};
        if (Array.isArray(content.items)) {
          content.items.forEach((item: any) => {
            if (item && item.medicationDisplay) {
              rxItems.push({
                prescriptionItemId: item.prescriptionItemId || item.itemId,
                medicationDisplay: item.medicationDisplay,
                doseValue: item.doseValue,
                doseUnit: item.doseUnit,
                route: item.route,
                catalogCode: item.catalogCode,
                authorStaffId: entry.author?.staffId,
              });
            }
          });
        }
      }
    });

    return rxItems;
  }, [timelineEntries]);

  // When nurse selects a doctor-prescribed order item
  const handleSelectRxItem = async (val: string) => {
    setSelectedPrescriptionItemId(val);
    const found = activePrescriptionItems.find(
      (it) => (it.prescriptionItemId && it.prescriptionItemId === val) || it.medicationDisplay === val
    );
    if (found) {
      setMedDisplay(found.medicationDisplay);
      if (found.doseValue) setMedDoseValue(String(found.doseValue));
      if (found.doseUnit) setMedDoseUnit(found.doseUnit);
      if (found.route) setMedRoute(found.route);

      setIsLoadingSafetyInfo(true);
      try {
        if (found.catalogCode && found.catalogCode.startsWith("MED-")) {
          const medId = parseInt(found.catalogCode.replace("MED-", ""), 10);
          if (!isNaN(medId)) {
            const detail = await getMedicineById(medId);
            setSelectedMedSafetyInfo(detail);
            return;
          }
        }
        const matches = await searchMedicines(found.medicationDisplay, 1);
        if (matches.length > 0) {
          const detail = await getMedicineById(matches[0].medicineId);
          setSelectedMedSafetyInfo(detail);
        } else {
          setSelectedMedSafetyInfo(null);
        }
      } catch (err) {
        console.error("Failed to load medication safety info:", err);
        setSelectedMedSafetyInfo(null);
      } finally {
        setIsLoadingSafetyInfo(false);
      }
    } else {
      setSelectedMedSafetyInfo(null);
    }
  };

  // Nursing entries stream
  const nursingEntries = useMemo(() => {
    return timelineEntries.filter((e) =>
      ["VITALS", "MEDICATION_ADMINISTRATION", "NURSING_NOTE", "FLUID_IO", "INCIDENT", "HANDOVER", "FLAG_FOR_DOCTOR"].includes(e.type)
    );
  }, [timelineEntries]);

  const filteredNursingStream = useMemo(() => {
    if (streamFilter === "ALL") return nursingEntries;
    return nursingEntries.filter((e) => e.type === streamFilter);
  }, [nursingEntries, streamFilter]);

  // Fluid balance calculation
  const fluidBalance = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;

    nursingEntries.forEach((e) => {
      if (e.type === "FLUID_IO") {
        const c = typeof e.content === "object" && e.content !== null ? (e.content as Record<string, unknown>) : {};
        const cat = String(c.category || "");
        const amt = Number(c.amount || 0);
        if (cat.startsWith("INTAKE")) totalIn += amt;
        if (cat.startsWith("OUTPUT")) totalOut += amt;
      }
    });

    return { totalIn, totalOut, balance: totalIn - totalOut };
  }, [nursingEntries]);

  // Submit Nursing Workflow Activity
  const handleSubmitNursingActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("No active clinical visit selected.");
      return;
    }
    if (!isNurse) {
      setErrorMessage("Role restriction: Nursing workflow entries may only be recorded by licensed nurse staff.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const payload: NurseWorkflowRequestPayload = {};

    // 1. VITALS
    if (activeActivityTab === "VITALS") {
      const measurements: VitalsMeasurementPayload[] = [];
      const nowIso = new Date().toISOString();

      if (systolic && diastolic) {
        measurements.push({ measurementType: "BLOOD_PRESSURE_SYSTOLIC", numericValue: parseFloat(systolic), unit: "mmHg", observedAt: nowIso });
        measurements.push({ measurementType: "BLOOD_PRESSURE_DIASTOLIC", numericValue: parseFloat(diastolic), unit: "mmHg", observedAt: nowIso });
      }
      if (heartRate) {
        measurements.push({ measurementType: "HEART_RATE", numericValue: parseFloat(heartRate), unit: "bpm", observedAt: nowIso });
      }
      if (spo2) {
        measurements.push({ measurementType: "SPO2", numericValue: parseFloat(spo2), unit: "%", observedAt: nowIso });
      }
      if (temperature) {
        measurements.push({ measurementType: "TEMPERATURE", numericValue: parseFloat(temperature), unit: "°C", observedAt: nowIso });
      }
      if (respRate) {
        measurements.push({ measurementType: "RESPIRATORY_RATE", numericValue: parseFloat(respRate), unit: "breaths/min", observedAt: nowIso });
      }

      if (measurements.length === 0) {
        setErrorMessage("Please enter at least one numeric vital measurement.");
        setIsSubmitting(false);
        return;
      }
      payload.vitals = { measurements };
    }

    // 2. MEDICATION ADMINISTRATION
    if (activeActivityTab === "MED_ADMIN") {
      if (!medDisplay.trim() || !medDoseValue || isNaN(parseFloat(medDoseValue))) {
        setErrorMessage("Please specify valid medication name and dose value.");
        setIsSubmitting(false);
        return;
      }
      payload.medicationAdministration = {
        medicationDisplay: medDisplay.trim(),
        doseValue: parseFloat(medDoseValue),
        doseUnit: medDoseUnit.trim(),
        route: medRoute.trim().toUpperCase(),
        administeredAt: new Date().toISOString(),
        prescriptionItemId: selectedPrescriptionItemId ? selectedPrescriptionItemId : undefined,
      };
    }

    // 3. NURSING NOTE
    if (activeActivityTab === "NOTE") {
      if (!nursingNote.trim()) {
        setErrorMessage("Nursing note content must not be blank.");
        setIsSubmitting(false);
        return;
      }
      payload.nursingNote = { note: nursingNote.trim() };
    }

    // 4. FLUID I/O
    if (activeActivityTab === "FLUID_IO") {
      if (!fluidAmount || isNaN(parseFloat(fluidAmount))) {
        setErrorMessage("Please provide a valid numeric fluid volume.");
        setIsSubmitting(false);
        return;
      }
      payload.fluidIo = {
        category: fluidCategory,
        amount: parseFloat(fluidAmount),
        unit: fluidUnit.trim(),
        recordedAt: new Date().toISOString(),
        notes: fluidNotes.trim() || undefined,
      };
    }

    // 5. INCIDENT
    if (activeActivityTab === "INCIDENT") {
      if (!incidentDescription.trim()) {
        setErrorMessage("Incident description must not be blank.");
        setIsSubmitting(false);
        return;
      }
      payload.incident = {
        incidentType: incidentType,
        severity: incidentSeverity,
        description: incidentDescription.trim(),
        occurredAt: new Date().toISOString(),
      };
    }

    // 6. HANDOVER
    if (activeActivityTab === "HANDOVER") {
      if (!handoverSummary.trim()) {
        setErrorMessage("Handover shift summary must not be blank.");
        setIsSubmitting(false);
        return;
      }
      payload.handover = {
        summary: handoverSummary.trim(),
        concerns: handoverConcerns.trim() || undefined,
        pendingActions: handoverPending.trim() || undefined,
      };
    }

    // 7. FLAG FOR DOCTOR
    if (activeActivityTab === "FLAG") {
      if (!flagMessage.trim()) {
        setErrorMessage("Flag alert message must not be blank.");
        setIsSubmitting(false);
        return;
      }
      payload.flagForDoctor = {
        message: flagMessage.trim(),
        priority: flagPriority,
        referencedEntryId: flagRefEntryId.trim() || undefined,
      };
    }

    try {
      const res = await executeNursingWorkflow(selectedEncounterId, payload);
      setSuccessMessage(
        `Nursing activity successfully recorded (${res.entries.length} entry signed to immutable record).`
      );

      // Reset form states
      if (activeActivityTab === "VITALS") {
        setSystolic(""); setDiastolic(""); setHeartRate(""); setSpo2(""); setTemperature(""); setRespRate("");
      } else if (activeActivityTab === "NOTE") {
        setNursingNote("");
      } else if (activeActivityTab === "FLUID_IO") {
        setFluidAmount(""); setFluidNotes("");
      } else if (activeActivityTab === "INCIDENT") {
        setIncidentDescription("");
      } else if (activeActivityTab === "HANDOVER") {
        setHandoverSummary(""); setHandoverConcerns(""); setHandoverPending("");
      } else if (activeActivityTab === "FLAG") {
        setFlagMessage(""); setFlagRefEntryId("");
      } else if (activeActivityTab === "MED_ADMIN") {
        setMedDisplay(""); setMedDoseValue(""); setSelectedPrescriptionItemId(""); setSelectedMedSafetyInfo(null);
      }

      // Refresh timeline
      const updatedTimeline = await getEncounterTimeline(selectedEncounterId, 0, 50, true);
      setTimelineEntries(updatedTimeline.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record nursing activity";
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

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  return (
    <div className="space-y-3 font-sans text-[13px] text-[#111827]">
      {/* Role Restriction Banner */}
        {!isNurse && (
          <div className="p-2.5 bg-[#FFFBEB] border border-[#FCD34D] rounded-[3px] text-[#92400E] text-[12px]">
            <strong>Read-Only Mode:</strong> Bedside nursing entries (vitals, medication administrations, fluid I/O) must be recorded by licensed nursing staff. You may review existing telemetry logs below.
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

        {/* Bedside Physiological Telemetry & Trend Graph */}
        <VitalsTrendChart timelineEntries={timelineEntries} />

        {/* Bedside Nursing Form Panel */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
            <div>
              <h2 className="text-[14px] font-semibold text-[#111827]">
                Bedside Nursing Documentation
              </h2>
              <p className="text-[12px] text-[#6B7280]">
                Record vitals, eMAR administrations against doctor orders, fluids, or shift handovers.
              </p>
            </div>

            {/* Fluid Balance Summary */}
            <div className="text-[12px] text-[#4B5563]">
              Intake: <strong className="font-semibold text-[#111827]">{fluidBalance.totalIn} ml</strong>
              <span className="mx-1.5 text-[#D1D5DB]">|</span>
              Output: <strong className="font-semibold text-[#111827]">{fluidBalance.totalOut} ml</strong>
              <span className="mx-1.5 text-[#D1D5DB]">|</span>
              Net: <strong className={`font-semibold ${fluidBalance.balance >= 0 ? "text-[#111827]" : "text-[#DC2626]"}`}>{fluidBalance.balance} ml</strong>
            </div>
          </div>

          {/* Activity Category Tabs (Flat text tabs with 2px blue underline) */}
          <div className="flex items-center gap-4 border-b border-[#D1D5DB] overflow-x-auto pb-0.5">
            {[
              { id: "VITALS", label: "Bedside Vitals" },
              { id: "MED_ADMIN", label: "eMAR Med Admin" },
              { id: "NOTE", label: "Nursing Note" },
              { id: "FLUID_IO", label: "Fluid I/O" },
              { id: "INCIDENT", label: "Incident Report" },
              { id: "HANDOVER", label: "Shift Handover" },
              { id: "FLAG", label: "Flag for Doctor" },
            ].map((tab) => {
              const isActive = activeActivityTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveActivityTab(tab.id as typeof activeActivityTab)}
                  className={`pb-2 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                      : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Activity Form Body */}
          <form onSubmit={handleSubmitNursingActivity} className="space-y-3 pt-1">
            {/* 1. VITALS */}
            {activeActivityTab === "VITALS" && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Systolic (mmHg)
                  </label>
                  <input
                    type="number"
                    placeholder="120"
                    value={systolic}
                    onChange={(e) => setSystolic(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Diastolic (mmHg)
                  </label>
                  <input
                    type="number"
                    placeholder="80"
                    value={diastolic}
                    onChange={(e) => setDiastolic(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Heart Rate (bpm)
                  </label>
                  <input
                    type="number"
                    placeholder="72"
                    value={heartRate}
                    onChange={(e) => setHeartRate(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    SpO2 (%)
                  </label>
                  <input
                    type="number"
                    placeholder="98"
                    value={spo2}
                    onChange={(e) => setSpo2(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Temp (°C)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="36.8"
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Resp Rate (/min)
                  </label>
                  <input
                    type="number"
                    placeholder="16"
                    value={respRate}
                    onChange={(e) => setRespRate(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
              </div>
            )}

            {/* 2. MEDICATION ADMINISTRATION */}
            {activeActivityTab === "MED_ADMIN" && (
              <div className="space-y-3">
                {activePrescriptionItems.length > 0 && (
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Link to Doctor Prescription Order
                    </label>
                    <select
                      value={selectedPrescriptionItemId}
                      onChange={(e) => handleSelectRxItem(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    >
                      <option value="">-- Select active doctor prescription order --</option>
                      {activePrescriptionItems.map((it, idx) => (
                        <option key={idx} value={it.prescriptionItemId || it.medicationDisplay}>
                          {it.medicationDisplay} • {it.doseValue} {it.doseUnit} • {it.route} (Prescribed by Dr. {it.authorStaffId || "Doctor"})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Medication Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Paracetamol"
                      value={medDisplay}
                      onChange={(e) => setMedDisplay(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      required
                      className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Dose Administered <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        placeholder="500"
                        value={medDoseValue}
                        onChange={(e) => setMedDoseValue(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        required
                        className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                      />
                      <input
                        type="text"
                        value={medDoseUnit}
                        onChange={(e) => setMedDoseUnit(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        className="w-16 h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Route
                    </label>
                    <select
                      value={medRoute}
                      onChange={(e) => setMedRoute(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    >
                      <option value="ORAL">Oral</option>
                      <option value="INTRAVENOUS">Intravenous (IV)</option>
                      <option value="SUBCUTANEOUS">Subcutaneous</option>
                      <option value="INTRAMUSCULAR">Intramuscular</option>
                      <option value="TOPICAL">Topical</option>
                      <option value="INHALATION">Inhalation</option>
                    </select>
                  </div>
                </div>

                {/* Safety Profile */}
                {selectedMedSafetyInfo && (
                  <div className="p-3 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#374151] space-y-1">
                    <div className="font-semibold text-[#111827]">
                      Pharmacological Profile: {selectedMedSafetyInfo.name}
                    </div>
                    {selectedMedSafetyInfo.sideEffects && (
                      <div>
                        <strong className="text-[#DC2626]">Adverse Reactions to Monitor:</strong> {selectedMedSafetyInfo.sideEffects}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 3. NURSING NOTE */}
            {activeActivityTab === "NOTE" && (
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Bedside Observation / Nursing Progress Note <span className="text-[#DC2626]">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Record patient comfort, wound dressing changes, mobility status..."
                  value={nursingNote}
                  onChange={(e) => setNursingNote(e.target.value)}
                  disabled={!isNurse || isSubmitting}
                  required
                  className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                />
              </div>
            )}

            {/* 4. FLUID I/O */}
            {activeActivityTab === "FLUID_IO" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Fluid Category
                  </label>
                  <select
                    value={fluidCategory}
                    onChange={(e) => setFluidCategory(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  >
                    <option value="INTAKE_ORAL">Intake (Oral)</option>
                    <option value="INTAKE_IV">Intake (IV Fluids)</option>
                    <option value="OUTPUT_URINE">Output (Urine)</option>
                    <option value="OUTPUT_DRAIN">Output (Surgical Drain)</option>
                    <option value="OUTPUT_EMESIS">Output (Emesis)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Amount (ml) <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="number"
                    placeholder="250"
                    value={fluidAmount}
                    onChange={(e) => setFluidAmount(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Notes / Site
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Normal Saline 0.9%"
                    value={fluidNotes}
                    onChange={(e) => setFluidNotes(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
              </div>
            )}

            {/* 5. INCIDENT */}
            {activeActivityTab === "INCIDENT" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Incident Classification
                    </label>
                    <select
                      value={incidentType}
                      onChange={(e) => setIncidentType(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    >
                      <option value="FALL">Patient Fall</option>
                      <option value="MEDICATION_VARIANCE">Medication Variance</option>
                      <option value="EQUIPMENT_FAIL">Equipment Malfunction</option>
                      <option value="BEHAVIORAL">Behavioral / Agitation</option>
                      <option value="OTHER">Other Clinical Event</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Severity Rating
                    </label>
                    <select
                      value={incidentSeverity}
                      onChange={(e) => setIncidentSeverity(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    >
                      <option value="MINOR">Minor (No Harm)</option>
                      <option value="MODERATE">Moderate (Monitoring Required)</option>
                      <option value="SEVERE">Severe (Immediate Intervention)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Event Description & Actions Taken <span className="text-[#DC2626]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Describe context, bedside assessment, doctor notification..."
                    value={incidentDescription}
                    onChange={(e) => setIncidentDescription(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
              </div>
            )}

            {/* 6. HANDOVER */}
            {activeActivityTab === "HANDOVER" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Shift Handover Summary <span className="text-[#DC2626]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Patient status, key treatments delivered during shift..."
                    value={handoverSummary}
                    onChange={(e) => setHandoverSummary(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Key Concerns / Watch Items
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Watch urine output; blood sugar check at 22:00"
                      value={handoverConcerns}
                      onChange={(e) => setHandoverConcerns(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Pending Actions for Incoming Shift
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Awaiting morning lab draw results"
                      value={handoverPending}
                      onChange={(e) => setHandoverPending(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 7. FLAG FOR DOCTOR */}
            {activeActivityTab === "FLAG" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Priority Level
                    </label>
                    <select
                      value={flagPriority}
                      onChange={(e) => setFlagPriority(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    >
                      <option value="ROUTINE">Routine (Review during ward rounds)</option>
                      <option value="URGENT">Urgent (Review within 1 hour)</option>
                      <option value="STAT">STAT (Immediate bedside review requested)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Referenced Entry ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Optional Entry ID triggering this flag"
                      value={flagRefEntryId}
                      onChange={(e) => setFlagRefEntryId(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] font-mono text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Clinical Alert Message for Doctor <span className="text-[#DC2626]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="State acute symptom change, abnormal vitals, or request for order modification..."
                    value={flagMessage}
                    onChange={(e) => setFlagMessage(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full p-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
              </div>
            )}

            {/* Submission Button */}
            {isNurse && (
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedEncounterId}
                  className="px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-[13px] rounded-[3px] shadow-none transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Recording..." : "Sign & Persist Nursing Entry"}
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Nursing Entries Stream Panel */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
            <div>
              <h3 className="font-semibold text-[14px] text-[#111827]">
                Bedside Nursing Entries Stream ({nursingEntries.length})
              </h3>
              <p className="text-[12px] text-[#6B7280]">
                Chronological nursing activities recorded for this clinical visit
              </p>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-2 overflow-x-auto text-[12px]">
              {[
                { id: "ALL", label: "All" },
                { id: "VITALS", label: "Vitals" },
                { id: "MEDICATION_ADMINISTRATION", label: "Meds" },
                { id: "NURSING_NOTE", label: "Notes" },
                { id: "FLUID_IO", label: "Fluids" },
                { id: "FLAG_FOR_DOCTOR", label: "Flags" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStreamFilter(f.id)}
                  className={`px-2 py-0.5 rounded-[3px] transition-colors cursor-pointer ${
                    streamFilter === f.id
                      ? "bg-[#2563EB] text-white font-semibold"
                      : "bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredNursingStream.length === 0 ? (
            <div className="py-8 text-center text-[#6B7280] text-[13px]">
              No nursing entries recorded for this filter yet.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredNursingStream.map((entry) => {
                const content = typeof entry.content === "object" && entry.content !== null ? (entry.content as Record<string, unknown>) : {};

                return (
                  <div
                    key={entry.entryId}
                    className="p-3 border border-[#E5E7EB] rounded-[3px] bg-white space-y-1 text-[13px]"
                  >
                    <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#111827]">
                          [{entry.type}]
                        </span>
                        <span className="font-medium text-[#111827]">
                          Nurse {entry.author?.staffId || "Staff"}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-[#374151] pt-1">
                      {entry.type === "VITALS" && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          {Boolean(content.systolic) && (
                            <span>BP: <strong className="text-[#111827]">{String(content.systolic)}/{String(content.diastolic)}</strong> mmHg</span>
                          )}
                          {Boolean(content.heartRate) && (
                            <span>Pulse: <strong className="text-[#111827]">{String(content.heartRate)}</strong> bpm</span>
                          )}
                          {Boolean(content.spo2) && (
                            <span>SpO2: <strong className="text-[#111827]">{String(content.spo2)}%</strong></span>
                          )}
                          {Boolean(content.temperature) && (
                            <span>Temp: <strong className="text-[#111827]">{String(content.temperature)}°C</strong></span>
                          )}
                          {Boolean(content.respiratoryRate) && (
                            <span>Resp: <strong className="text-[#111827]">{String(content.respiratoryRate)}/min</strong></span>
                          )}
                        </div>
                      )}

                      {entry.type === "MEDICATION_ADMINISTRATION" && (
                        <div>
                          <strong className="text-[#111827]">{String(content.medicationDisplay || "Medication")}</strong> — {String(content.doseValue || "")} {String(content.doseUnit || "")} via {String(content.route || "")}
                        </div>
                      )}

                      {entry.type === "NURSING_NOTE" && (
                        <div>{String(content.note || "")}</div>
                      )}

                      {entry.type === "FLUID_IO" && (
                        <div>
                          <strong>{String(content.category || "")}:</strong> {String(content.amount || "")} {String(content.unit || "ml")} {content.notes ? `(${String(content.notes)})` : ""}
                        </div>
                      )}

                      {entry.type === "FLAG_FOR_DOCTOR" && (
                        <div className="text-[#DC2626]">
                          <strong>[{String(content.priority || "FLAG")}]:</strong> {String(content.message || content.note || "")}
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
  );
}

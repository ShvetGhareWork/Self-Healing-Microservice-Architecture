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
import InactivityLogout from "./InactivityLogout";
import {
  Calendar,
  Clock,
  Droplet,
  ShieldCheck,
  AlertCircle,
  PlusCircle,
  CheckCircle2,
  FileHeart,
  Pill,
  Syringe,
  FileText,
  AlertTriangle,
  RefreshCw,
  Lock,
  Activity,
  History,
  Info,
  Layers,
  Flag,
  ArrowDownCircle,
  ArrowUpCircle,
  ClipboardCheck,
  UserCheck,
  Check
} from "lucide-react";

interface NurseWorkspaceProps {
  patientId: string | number;
}

export default function NurseWorkspace({ patientId }: NurseWorkspaceProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Patient & Encounter
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const [timelineEntries, setTimelineEntries] = useState<ClinicalEntryDto[]>([]);

  // Loading & Feedback
  const [isLoading, setIsLoading] = useState<boolean>(true);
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
        externalReferences: { reason: "Bedside Point-of-Care Encounter" },
      });
      setEncounters((prev) => [newEnc, ...prev]);
      setSelectedEncounterId(newEnc.encounterId);
      await loadTimelineForEncounter(newEnc.encounterId);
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
        await loadTimelineForEncounter(activeEncId);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical data";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  const loadTimelineForEncounter = async (encId: string) => {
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
    await loadTimelineForEncounter(encId);
  };

  // Extract doctor prescriptions from encounter timeline
  const activePrescriptionItems = useMemo(() => {
    const rxEntries = timelineEntries.filter((e) => e.type === "PRESCRIPTION");
    const items: Array<{
      prescriptionItemId?: string;
      medicationDisplay: string;
      catalogCode?: string;
      doseValue: number;
      doseUnit: string;
      route: string;
      frequency?: string;
      duration?: string;
      authorStaffId?: string;
    }> = [];

    rxEntries.forEach((rx) => {
      const content = typeof rx.content === "object" && rx.content !== null ? (rx.content as Record<string, unknown>) : {};
      if (Array.isArray(content.items)) {
        content.items.forEach((it: Record<string, unknown>) => {
          items.push({
            prescriptionItemId: it.prescriptionItemId ? String(it.prescriptionItemId) : undefined,
            medicationDisplay: String(it.medicationDisplay || "Medication"),
            catalogCode: it.catalogCode ? String(it.catalogCode) : undefined,
            doseValue: Number(it.doseValue || 0),
            doseUnit: String(it.doseUnit || "mg"),
            route: String(it.route || "ORAL"),
            frequency: it.frequency ? String(it.frequency) : undefined,
            duration: it.duration ? String(it.duration) : undefined,
            authorStaffId: rx.author?.staffId,
          });
        });
      }
    });

    return items;
  }, [timelineEntries]);

  // Auto-fill administration form when selecting prescription item
  const handleSelectRxItem = async (itemId: string) => {
    setSelectedPrescriptionItemId(itemId);
    const found = activePrescriptionItems.find((it) => it.prescriptionItemId === itemId);
    if (found) {
      setMedDisplay(found.medicationDisplay);
      setMedDoseValue(String(found.doseValue));
      setMedDoseUnit(found.doseUnit);
      setMedRoute(found.route);

      // Fetch clinical knowledge / side effects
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
        // Fallback search by medication name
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
      setErrorMessage("Role restriction: Nursing workflow entries may only be recorded by licensed Nurse staff.");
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
        `Nursing activity successfully signed and permanently recorded (${res.entries.length} entry created).`
      );

      // Reset form states
      if (activeActivityTab === "VITALS") {
        setSystolic(""); setDiastolic(""); setHeartRate(""); setSpo2(""); setTemperature(""); setRespRate("");
      } else if (activeActivityTab === "MED_ADMIN") {
        setMedDisplay(""); setMedDoseValue(""); setSelectedPrescriptionItemId("");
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
      }

      await loadTimelineForEncounter(selectedEncounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record nursing activity";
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

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  return (
    <ClinicalAppShell activeNav="directory" title="Vitals & Nursing Care">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="vitals"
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

            {/* Visit Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Active Visit:</span>
              {encounters.length > 0 ? (
                <select
                  value={selectedEncounterId || ""}
                  onChange={(e) => handleSelectEncounter(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-[#006a61] font-bold focus:outline-none focus:border-[#006a61]"
                >
                  {encounters.map((enc, idx) => (
                    <option key={enc.encounterId} value={enc.encounterId}>
                      Visit #{idx + 1} ({formatDateTime(enc.createdAt)})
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
                  {isCreatingEncounter ? "Starting..." : "+ Start Bedside Visit"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Role Restriction Banner */}
        {!isNurse && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-800">Read-Only Mode — Nurse Role Required</div>
              <div className="mt-0.5 text-amber-700 leading-relaxed">
                You are currently signed in with doctor / administrative credentials. In accordance with clinical governance, bedside nursing entries (vitals, medication administrations, shift handover, fluid I/O) must be recorded by licensed nurse staff. You may review the entries stream below.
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
                <div className="font-bold text-emerald-800">Nursing Entry Recorded</div>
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

        {/* Nursing Action Tabs Bar */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Record Bedside Nursing Activity</h3>
              <p className="text-xs text-slate-500">
                Document vital signs, administrations against doctor orders, or raise flags for doctor
              </p>
            </div>

            {/* Quick fluid stats pill */}
            <div className="flex items-center gap-3 text-xs bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <span className="text-slate-500">Fluid Intake: <strong className="text-emerald-700">{fluidBalance.totalIn} ml</strong></span>
              <span>•</span>
              <span className="text-slate-500">Output: <strong className="text-amber-700">{fluidBalance.totalOut} ml</strong></span>
              <span>•</span>
              <span className="text-slate-500">Net: <strong className={fluidBalance.balance >= 0 ? "text-[#006a61]" : "text-rose-600"}>{fluidBalance.balance} ml</strong></span>
            </div>
          </div>

          {/* Activity Category Selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: "VITALS", label: "Bedside Vitals", icon: FileHeart },
              { id: "MED_ADMIN", label: "eMAR Med Admin", icon: Syringe },
              { id: "NOTE", label: "Nursing Note", icon: FileText },
              { id: "FLUID_IO", label: "Fluid I/O", icon: Droplet },
              { id: "INCIDENT", label: "Incident Report", icon: AlertTriangle },
              { id: "HANDOVER", label: "Shift Handover", icon: ClipboardCheck },
              { id: "FLAG", label: "Flag for Doctor", icon: Flag },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeActivityTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveActivityTab(tab.id as typeof activeActivityTab)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-[#006a61] text-white shadow-2xs font-bold"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Activity Forms */}
          <form onSubmit={handleSubmitNursingActivity} className="space-y-4 pt-2">
            {/* 1. VITALS */}
            {activeActivityTab === "VITALS" && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Systolic (mmHg)
                  </label>
                  <input
                    type="number"
                    placeholder="120"
                    value={systolic}
                    onChange={(e) => setSystolic(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Diastolic (mmHg)
                  </label>
                  <input
                    type="number"
                    placeholder="80"
                    value={diastolic}
                    onChange={(e) => setDiastolic(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Heart Rate (bpm)
                  </label>
                  <input
                    type="number"
                    placeholder="72"
                    value={heartRate}
                    onChange={(e) => setHeartRate(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    SpO2 (%)
                  </label>
                  <input
                    type="number"
                    placeholder="98"
                    value={spo2}
                    onChange={(e) => setSpo2(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Temp (°C)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="36.8"
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Resp Rate (/min)
                  </label>
                  <input
                    type="number"
                    placeholder="16"
                    value={respRate}
                    onChange={(e) => setRespRate(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
              </div>
            )}

            {/* 2. MEDICATION ADMINISTRATION (eMAR) */}
            {activeActivityTab === "MED_ADMIN" && (
              <div className="space-y-4">
                {activePrescriptionItems.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Link to Doctor Prescription Order
                    </label>
                    <select
                      value={selectedPrescriptionItemId}
                      onChange={(e) => handleSelectRxItem(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#006a61]"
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Medication Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Paracetamol"
                      value={medDisplay}
                      onChange={(e) => setMedDisplay(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      required
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Dose Administered <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        placeholder="500"
                        value={medDoseValue}
                        onChange={(e) => setMedDoseValue(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        required
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                      />
                      <input
                        type="text"
                        value={medDoseUnit}
                        onChange={(e) => setMedDoseUnit(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        className="w-16 bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Route
                    </label>
                    <select
                      value={medRoute}
                      onChange={(e) => setMedRoute(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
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

                {/* Clinical Safety & Side-Effect Advisory */}
                {isLoadingSafetyInfo && (
                  <div className="p-3 bg-teal-50/60 border border-teal-100 rounded-xl text-xs text-teal-800 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-600" />
                    <span>Retrieving verified pharmacological safety data...</span>
                  </div>
                )}

                {selectedMedSafetyInfo && !isLoadingSafetyInfo && (
                  <div className="p-3.5 bg-gradient-to-r from-teal-50/80 to-emerald-50/80 border border-teal-200/80 rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold text-teal-900">
                        <Pill className="w-4 h-4 text-teal-700" />
                        <span>Clinical Safety Profile: {selectedMedSafetyInfo.name}</span>
                      </div>
                      {selectedMedSafetyInfo.habitForming && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-700" /> Controlled Substance
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                      <div>
                        <span className="font-semibold text-slate-900">Active Salt / Composition:</span>{" "}
                        <span className="text-slate-600">
                          {selectedMedSafetyInfo.shortComposition1 || "Standard compound"}
                          {selectedMedSafetyInfo.shortComposition2 ? ` + ${selectedMedSafetyInfo.shortComposition2}` : ""}
                        </span>
                      </div>
                      {selectedMedSafetyInfo.manufacturerName && (
                        <div>
                          <span className="font-semibold text-slate-900">Manufacturer:</span>{" "}
                          <span className="text-slate-600">{selectedMedSafetyInfo.manufacturerName}</span>
                        </div>
                      )}
                    </div>

                    {selectedMedSafetyInfo.sideEffects && (
                      <div className="bg-white/80 p-2.5 rounded-lg border border-teal-100">
                        <span className="font-bold text-rose-800 flex items-center gap-1 mb-0.5">
                          <AlertCircle className="w-3 h-3 text-rose-600" /> Watch for Side Effects / Adverse Reactions:
                        </span>
                        <p className="text-slate-700 text-[11px] leading-relaxed">
                          {selectedMedSafetyInfo.sideEffects}
                        </p>
                      </div>
                    )}

                    {selectedMedSafetyInfo.uses && selectedMedSafetyInfo.uses.length > 0 && (
                      <div className="text-[11px] text-teal-900">
                        <span className="font-semibold">Indicated For:</span> {selectedMedSafetyInfo.uses.join(" • ")}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 3. NURSING NOTE */}
            {activeActivityTab === "NOTE" && (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Bedside Observation / Nursing Progress Note <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Record patient comfort, wound dressing changes, mobility status..."
                  value={nursingNote}
                  onChange={(e) => setNursingNote(e.target.value)}
                  disabled={!isNurse || isSubmitting}
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                />
              </div>
            )}

            {/* 4. FLUID I/O */}
            {activeActivityTab === "FLUID_IO" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Fluid Category
                  </label>
                  <select
                    value={fluidCategory}
                    onChange={(e) => setFluidCategory(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  >
                    <option value="INTAKE_ORAL">Intake (Oral)</option>
                    <option value="INTAKE_IV">Intake (IV Fluids)</option>
                    <option value="OUTPUT_URINE">Output (Urine)</option>
                    <option value="OUTPUT_DRAIN">Output (Surgical Drain)</option>
                    <option value="OUTPUT_EMESIS">Output (Emesis)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Amount (ml) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    placeholder="250"
                    value={fluidAmount}
                    onChange={(e) => setFluidAmount(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Notes / Site
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Normal Saline 0.9%"
                    value={fluidNotes}
                    onChange={(e) => setFluidNotes(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
              </div>
            )}

            {/* 5. INCIDENT */}
            {activeActivityTab === "INCIDENT" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Incident Classification
                    </label>
                    <select
                      value={incidentType}
                      onChange={(e) => setIncidentType(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                    >
                      <option value="FALL">Patient Fall</option>
                      <option value="MEDICATION_VARIANCE">Medication Variance</option>
                      <option value="EQUIPMENT_FAIL">Equipment Malfunction</option>
                      <option value="BEHAVIORAL">Behavioral / Agitation</option>
                      <option value="OTHER">Other Clinical Event</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Severity Rating
                    </label>
                    <select
                      value={incidentSeverity}
                      onChange={(e) => setIncidentSeverity(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                    >
                      <option value="MINOR">Minor (No Harm)</option>
                      <option value="MODERATE">Moderate (Monitoring Required)</option>
                      <option value="SEVERE">Severe (Immediate Intervention)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Event Description & Actions Taken <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Describe context, bedside assessment, doctor notification..."
                    value={incidentDescription}
                    onChange={(e) => setIncidentDescription(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
              </div>
            )}

            {/* 6. HANDOVER */}
            {activeActivityTab === "HANDOVER" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Shift Handover Summary <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Patient status, key treatments delivered during shift..."
                    value={handoverSummary}
                    onChange={(e) => setHandoverSummary(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Key Concerns / Watch Items
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Watch urine output; blood sugar check at 22:00"
                      value={handoverConcerns}
                      onChange={(e) => setHandoverConcerns(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Pending Actions for Incoming Shift
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Awaiting morning lab draw results"
                      value={handoverPending}
                      onChange={(e) => setHandoverPending(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 7. FLAG FOR DOCTOR */}
            {activeActivityTab === "FLAG" && (
              <div className="space-y-3 bg-amber-50/60 p-4 rounded-xl border border-amber-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-amber-900 uppercase mb-1">
                      Priority Level
                    </label>
                    <select
                      value={flagPriority}
                      onChange={(e) => setFlagPriority(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-sm text-amber-950 focus:outline-none focus:border-amber-500"
                    >
                      <option value="ROUTINE">Routine (Review during ward rounds)</option>
                      <option value="URGENT">Urgent (Review within 1 hour)</option>
                      <option value="STAT">STAT (Immediate bedside review requested)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-amber-900 uppercase mb-1">
                      Referenced Entry ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Optional Entry ID triggering this flag"
                      value={flagRefEntryId}
                      onChange={(e) => setFlagRefEntryId(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-sm text-amber-950 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-amber-900 uppercase mb-1">
                    Clinical Alert Message for Doctor <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="State acute symptom change, abnormal vitals, or request for order modification..."
                    value={flagMessage}
                    onChange={(e) => setFlagMessage(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full bg-white border border-amber-300 rounded-xl p-3 text-sm text-amber-950 focus:outline-none focus:border-amber-500"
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
                  className="px-6 py-2.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50 flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>Recording...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Sign & Persist Nursing Entry</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Nursing Entries Stream */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">
                Bedside Nursing Entries Stream ({nursingEntries.length})
              </h3>
              <p className="text-xs text-slate-500">Chronological nursing activities recorded for this visit</p>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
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
                  onClick={() => setStreamFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    streamFilter === f.id
                      ? "bg-[#006a61] text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredNursingStream.length === 0 ? (
            <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
              <Activity className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold">No nursing entries recorded for this filter yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNursingStream.map((entry) => {
                const content = typeof entry.content === "object" && entry.content !== null ? (entry.content as Record<string, unknown>) : {};

                return (
                  <div
                    key={entry.entryId}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-all text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#eff4ff] text-[#006a61] border border-[#006a61]/20">
                          {entry.type}
                        </span>
                        <span className="font-bold text-slate-800">
                          Nurse {entry.author?.staffId}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-slate-700 leading-relaxed">
                      {entry.type === "VITALS" && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-2.5 rounded-lg border border-slate-200">
                          {Boolean(content.systolic) && <div><span className="text-slate-400">BP:</span> <strong>{String(content.systolic)}/{String(content.diastolic)}</strong> mmHg</div>}
                          {Boolean(content.heartRate) && <div><span className="text-slate-400">Pulse:</span> <strong>{String(content.heartRate)}</strong> bpm</div>}
                          {Boolean(content.spo2) && <div><span className="text-slate-400">SpO2:</span> <strong>{String(content.spo2)}</strong>%</div>}
                          {Boolean(content.temperature) && <div><span className="text-slate-400">Temp:</span> <strong>{String(content.temperature)}</strong>°C</div>}
                        </div>
                      )}

                      {entry.type === "MEDICATION_ADMINISTRATION" && (
                        <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                          <strong className="text-slate-900">{String(content.medicationDisplay || "Medication")}</strong> — {String(content.doseValue || "")} {String(content.doseUnit || "")} via {String(content.route || "")}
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
                        <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-amber-900">
                          <strong>{String(content.priority || "FLAG")}:</strong> {String(content.message || content.note || "")}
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
      </div>
    </ClinicalAppShell>
  );
}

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
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);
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
      <div className="w-full space-y-3 font-sans text-slate-900">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="vitals"
          patientName={patientDisplayName}
          mrn={patient ? (patient.patientId || `#${patient.id}`) : undefined}
        />

        {/* Patient Banner Strip */}
        {patient && (
          <PatientBannerStrip patient={patient} patientId={patientId} />
        )}

        {/* Active Bedside Visit & Fluid Stats Strip */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Active Bedside Visit:</span>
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
                {isCreatingEncounter ? "Starting..." : "+ Start Bedside Visit"}
              </button>
            )}
          </div>

          {/* Quick fluid stats in clean plain text */}
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <span>Fluid Intake: <strong className="text-slate-900 font-mono">{fluidBalance.totalIn} ml</strong></span>
            <span className="text-slate-300">|</span>
            <span>Output: <strong className="text-slate-900 font-mono">{fluidBalance.totalOut} ml</strong></span>
            <span className="text-slate-300">|</span>
            <span>Net: <strong className={`font-mono ${fluidBalance.balance >= 0 ? "text-[#1D4ED8]" : "text-[#DC2626]"}`}>{fluidBalance.balance} ml</strong></span>
          </div>
        </div>

          {/* Zero Encounter Quick-Start Banner */}
          {encounters.length === 0 && !isLoading && (
            <NoActiveEncounterBanner
              onStartVisit={handleCreateQuickEncounter}
              isCreating={isCreatingEncounter}
              sectionName="bedside vitals, fluid I/O, eMAR administrations, or shift notes"
            />
          )}

          {/* Role Restriction Banner */}
          {!isNurse && (
            <div className="p-3 rounded-[3px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-amber-900">Read-Only Mode — Nurse Credentials Required</div>
                <div className="mt-0.5 text-amber-800 leading-relaxed">
                  You are signed in with credentials without bedside nursing permissions. Bedside nursing entries (vitals, medication administrations, shift handover, fluid I/O) must be recorded by licensed nurse staff. You may review existing entries below.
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
                  <div className="font-semibold text-emerald-900">Nursing Entry Recorded</div>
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

          {/* Record Bedside Nursing Activity Panel */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 space-y-4">
            <div className="border-b border-[#E5E7EB] pb-2.5">
              <h3 className="font-semibold text-sm text-slate-900">Record Bedside Nursing Activity</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Document vital signs, eMAR administrations against doctor orders, fluid balance, or raise clinical flags.
              </p>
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
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                      isActive
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-[#F3F4F6] text-slate-700 hover:bg-[#E5E7EB] border border-[#D1D5DB]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Activity Forms */}
            <form onSubmit={handleSubmitNursingActivity} className="space-y-4 pt-1">
              {/* 1. VITALS */}
              {activeActivityTab === "VITALS" && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Systolic (mmHg)
                    </label>
                    <input
                      type="number"
                      placeholder="120"
                      value={systolic}
                      onChange={(e) => setSystolic(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Diastolic (mmHg)
                    </label>
                    <input
                      type="number"
                      placeholder="80"
                      value={diastolic}
                      onChange={(e) => setDiastolic(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Heart Rate (bpm)
                    </label>
                    <input
                      type="number"
                      placeholder="72"
                      value={heartRate}
                      onChange={(e) => setHeartRate(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      SpO2 (%)
                    </label>
                    <input
                      type="number"
                      placeholder="98"
                      value={spo2}
                      onChange={(e) => setSpo2(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Temp (°C)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="36.8"
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Resp Rate (/min)
                    </label>
                    <input
                      type="number"
                      placeholder="16"
                      value={respRate}
                      onChange={(e) => setRespRate(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
              )}

              {/* 2. MEDICATION ADMINISTRATION (eMAR) */}
              {activeActivityTab === "MED_ADMIN" && (
                <div className="space-y-3">
                  {activePrescriptionItems.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Link to Doctor Prescription Order
                      </label>
                      <ThemedSelect
                        value={selectedPrescriptionItemId}
                        onChange={(val) => handleSelectRxItem(val)}
                        disabled={!isNurse || isSubmitting}
                        placeholder="-- Select active doctor prescription order --"
                        options={[
                          { value: "", label: "-- Select active doctor prescription order --" },
                          ...activePrescriptionItems.map((it) => ({
                            value: it.prescriptionItemId || it.medicationDisplay,
                            label: `${it.medicationDisplay} • ${it.doseValue} ${it.doseUnit} • ${it.route} (Prescribed by Dr. ${it.authorStaffId || "Doctor"})`,
                          })),
                        ]}
                        className="w-full"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Medication Name <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Paracetamol"
                        value={medDisplay}
                        onChange={(e) => setMedDisplay(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        required
                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Dose Administered <span className="text-[#DC2626]">*</span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          placeholder="500"
                          value={medDoseValue}
                          onChange={(e) => setMedDoseValue(e.target.value)}
                          disabled={!isNurse || isSubmitting}
                          required
                          className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                        />
                        <input
                          type="text"
                          value={medDoseUnit}
                          onChange={(e) => setMedDoseUnit(e.target.value)}
                          disabled={!isNurse || isSubmitting}
                          className="w-16 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Route
                      </label>
                      <ThemedSelect
                        value={medRoute}
                        onChange={(val) => setMedRoute(val)}
                        disabled={!isNurse || isSubmitting}
                        options={[
                          { value: "ORAL", label: "Oral" },
                          { value: "INTRAVENOUS", label: "Intravenous (IV)" },
                          { value: "SUBCUTANEOUS", label: "Subcutaneous" },
                          { value: "INTRAMUSCULAR", label: "Intramuscular" },
                          { value: "TOPICAL", label: "Topical" },
                          { value: "INHALATION", label: "Inhalation" },
                        ]}
                        className="w-full"
                      />
                    </div>
                  </div>

                  {/* Clinical Safety Advisory */}
                  {isLoadingSafetyInfo && (
                    <div className="p-2.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-600 flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                      <span>Retrieving verified pharmacological safety data...</span>
                    </div>
                  )}

                  {selectedMedSafetyInfo && !isLoadingSafetyInfo && (
                    <div className="p-3 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] space-y-2 text-xs">
                      <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-1.5">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <Pill className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          <span>Pharmacological Safety: {selectedMedSafetyInfo.name}</span>
                        </div>
                        {selectedMedSafetyInfo.habitForming && (
                          <span className="px-1.5 py-0.5 rounded-[2px] text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                            Controlled Substance
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                        <div>
                          <span className="font-semibold text-slate-900">Composition:</span>{" "}
                          <span>
                            {selectedMedSafetyInfo.shortComposition1 || "Standard compound"}
                            {selectedMedSafetyInfo.shortComposition2 ? ` + ${selectedMedSafetyInfo.shortComposition2}` : ""}
                          </span>
                        </div>
                        {selectedMedSafetyInfo.manufacturerName && (
                          <div>
                            <span className="font-semibold text-slate-900">Manufacturer:</span>{" "}
                            <span>{selectedMedSafetyInfo.manufacturerName}</span>
                          </div>
                        )}
                      </div>

                      {selectedMedSafetyInfo.sideEffects && (
                        <div className="bg-white p-2 rounded-[2px] border border-[#D1D5DB]">
                          <span className="font-semibold text-[#DC2626] flex items-center gap-1 mb-0.5">
                            <AlertCircle className="w-3 h-3 text-[#DC2626]" /> Potential Adverse Reactions:
                          </span>
                          <p className="text-slate-700 text-[11px] leading-relaxed">
                            {selectedMedSafetyInfo.sideEffects}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 3. NURSING NOTE */}
              {activeActivityTab === "NOTE" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bedside Observation / Nursing Progress Note <span className="text-[#DC2626]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Record patient comfort, wound dressing changes, mobility status, bedside observations..."
                    value={nursingNote}
                    onChange={(e) => setNursingNote(e.target.value)}
                    disabled={!isNurse || isSubmitting}
                    required
                    className="w-full bg-white border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              )}

              {/* 4. FLUID I/O */}
              {activeActivityTab === "FLUID_IO" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Fluid Category
                    </label>
                    <ThemedSelect
                      value={fluidCategory}
                      onChange={(val) => setFluidCategory(val)}
                      disabled={!isNurse || isSubmitting}
                      options={[
                        { value: "INTAKE_ORAL", label: "Intake (Oral)" },
                        { value: "INTAKE_IV", label: "Intake (IV Fluids)" },
                        { value: "OUTPUT_URINE", label: "Output (Urine)" },
                        { value: "OUTPUT_DRAIN", label: "Output (Surgical Drain)" },
                        { value: "OUTPUT_EMESIS", label: "Output (Emesis)" },
                      ]}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Amount (ml) <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      placeholder="250"
                      value={fluidAmount}
                      onChange={(e) => setFluidAmount(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      required
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Notes / Fluid Site
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Normal Saline 0.9%"
                      value={fluidNotes}
                      onChange={(e) => setFluidNotes(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
              )}

              {/* 5. INCIDENT */}
              {activeActivityTab === "INCIDENT" && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Incident Classification
                      </label>
                      <ThemedSelect
                        value={incidentType}
                        onChange={(val) => setIncidentType(val)}
                        disabled={!isNurse || isSubmitting}
                        options={[
                          { value: "FALL", label: "Patient Fall" },
                          { value: "MEDICATION_VARIANCE", label: "Medication Variance" },
                          { value: "EQUIPMENT_FAIL", label: "Equipment Malfunction" },
                          { value: "BEHAVIORAL", label: "Behavioral / Agitation" },
                          { value: "OTHER", label: "Other Clinical Event" },
                        ]}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Severity Rating
                      </label>
                      <ThemedSelect
                        value={incidentSeverity}
                        onChange={(val) => setIncidentSeverity(val)}
                        disabled={!isNurse || isSubmitting}
                        options={[
                          { value: "MINOR", label: "Minor (No Harm)" },
                          { value: "MODERATE", label: "Moderate (Monitoring Required)" },
                          { value: "SEVERE", label: "Severe (Immediate Intervention)" },
                        ]}
                        className="w-full"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Event Description & Actions Taken <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Describe context, bedside assessment, doctor notification..."
                      value={incidentDescription}
                      onChange={(e) => setIncidentDescription(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      required
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
              )}

              {/* 6. HANDOVER */}
              {activeActivityTab === "HANDOVER" && (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Shift Handover Summary <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Patient status, treatments delivered during shift..."
                      value={handoverSummary}
                      onChange={(e) => setHandoverSummary(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      required
                      className="w-full bg-white border border-[#D1D5DB] rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Key Concerns / Watch Items
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Watch urine output; blood sugar check at 22:00"
                        value={handoverConcerns}
                        onChange={(e) => setHandoverConcerns(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pending Actions for Incoming Shift
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Awaiting morning lab draw results"
                        value={handoverPending}
                        onChange={(e) => setHandoverPending(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 7. FLAG FOR DOCTOR */}
              {activeActivityTab === "FLAG" && (
                <div className="space-y-2.5 bg-amber-50 p-3 rounded-[3px] border border-amber-300">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-amber-900 mb-1">
                        Priority Level
                      </label>
                      <ThemedSelect
                        value={flagPriority}
                        onChange={(val) => setFlagPriority(val)}
                        disabled={!isNurse || isSubmitting}
                        options={[
                          { value: "ROUTINE", label: "Routine (Review during ward rounds)" },
                          { value: "URGENT", label: "Urgent (Review within 1 hour)" },
                          { value: "STAT", label: "STAT (Immediate bedside review requested)" },
                        ]}
                        className="w-full border-amber-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-amber-900 mb-1">
                        Referenced Entry ID (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="Optional Entry ID triggering this flag"
                        value={flagRefEntryId}
                        onChange={(e) => setFlagRefEntryId(e.target.value)}
                        disabled={!isNurse || isSubmitting}
                        className="w-full bg-white border border-amber-300 rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-amber-600 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-amber-900 mb-1">
                      Clinical Alert Message for Doctor <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      rows={2}
                      placeholder="State acute symptom change, abnormal vitals, or request for order modification..."
                      value={flagMessage}
                      onChange={(e) => setFlagMessage(e.target.value)}
                      disabled={!isNurse || isSubmitting}
                      required
                      className="w-full bg-white border border-amber-300 rounded-[3px] p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-600"
                    />
                  </div>
                </div>
              )}

              {/* Submission Button */}
              {isNurse && (
                <div className="flex items-center justify-end gap-2.5 pt-2.5 border-t border-[#E5E7EB]">
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedEncounterId}
                    className="px-3.5 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-none transition-colors"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                        <span>Recording...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Sign & Persist Nursing Entry</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Bedside Nursing Entries Stream: Table-like list with plain text filter row */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Bedside Nursing Entries Stream ({filteredNursingStream.length})
              </h2>

              {/* Simple text links filters */}
              <div className="flex items-center gap-1.5 text-xs text-slate-500 select-none">
                <span>Filter:</span>
                {[
                  { id: "ALL", label: "All" },
                  { id: "VITALS", label: "Vitals" },
                  { id: "MEDICATION_ADMINISTRATION", label: "Meds" },
                  { id: "NURSING_NOTE", label: "Notes" },
                  { id: "FLUID_IO", label: "Fluids" },
                  { id: "FLAG_FOR_DOCTOR", label: "Flags" },
                ].map((f, i, arr) => (
                  <React.Fragment key={f.id}>
                    <button
                      type="button"
                      onClick={() => setStreamFilter(f.id)}
                      className={`cursor-pointer ${
                        streamFilter === f.id
                          ? "text-[#1D4ED8] underline font-bold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {f.label}
                    </button>
                    {i < arr.length - 1 && <span className="text-slate-300">|</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
              {isLoadingTimeline ? (
                <div className="p-3 text-xs text-slate-500">Loading nursing stream...</div>
              ) : filteredNursingStream.length === 0 ? (
                <div className="p-3 text-xs text-slate-500">
                  No nursing entries recorded for this filter yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-slate-600 font-semibold text-[11px]">
                      <th className="py-1.5 px-3 w-[150px]">Time</th>
                      <th className="py-1.5 px-3 w-[180px]">Author</th>
                      <th className="py-1.5 px-3 w-[150px]">Type</th>
                      <th className="py-1.5 px-3">Content</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredNursingStream.map((entry) => {
                      const authorStaff = entry.author?.staffId || "NRS-2026-0001";
                      const authorRole = entry.author?.role || "NURSE";

                      return (
                        <tr key={entry.entryId} className="hover:bg-[#F9FAFB] align-top text-slate-800">
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {formatDateTime(entry.recordedAt)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {authorStaff} ({authorRole})
                          </td>
                          <td className="py-2.5 px-3">
                            <strong className="font-bold text-slate-900 text-xs uppercase">
                              {entry.type.replace(/_/g, " ")}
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

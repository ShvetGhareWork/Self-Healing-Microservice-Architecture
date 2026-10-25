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
  PrescriptionItemDto,
  MedicineSearchResult,
} from "@/lib/api/clinicalApi";
import MedicineSearchAutocomplete from "./MedicineSearchAutocomplete";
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
  Pill,
  FlaskConical,
  Scan,
  Syringe,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  FileText,
  History,
  Info,
  Check,
  Layers,
  Activity
} from "lucide-react";

interface ClinicalOrdersProps {
  patientId: string | number;
}

export default function ClinicalOrders({ patientId }: ClinicalOrdersProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Patient & Encounter State
  const [patient, setPatient] = useState<PatientDto | null>(null);
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const [ordersEntries, setOrdersEntries] = useState<ClinicalEntryDto[]>([]);

  // Loading & Feedback
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Tab State: "PRESCRIPTION" | "DIAGNOSTIC"
  const [activeTab, setActiveTab] = useState<"PRESCRIPTION" | "DIAGNOSTIC">("PRESCRIPTION");
  const [orderHistoryFilter, setOrderHistoryFilter] = useState<string>("ALL");

  // --- Prescription Form State ---
  const [rxItems, setRxItems] = useState<Array<{
    medicationDisplay: string;
    doseValue: string;
    doseUnit: string;
    route: string;
    frequency: string;
    duration: string;
    catalogCode: string;
  }>>([
    {
      medicationDisplay: "",
      doseValue: "",
      doseUnit: "mg",
      route: "ORAL",
      frequency: "Every 8 hours",
      duration: "7 days",
      catalogCode: "",
    },
  ]);

  // --- Diagnostic Requisition Form State ---
  const [diagnosticType, setDiagnosticType] = useState<"LAB_ORDER" | "IMAGING_ORDER" | "PROCEDURE_ORDER">("LAB_ORDER");
  const [requestedItem, setRequestedItem] = useState<string>("");
  const [priority, setPriority] = useState<"ROUTINE" | "URGENT" | "STAT">("ROUTINE");
  const [indication, setIndication] = useState<string>("");
  const [catalogCode, setCatalogCode] = useState<string>("");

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
        externalReferences: { reason: "Doctor Orders & Diagnostic Requisition Encounter" },
      });
      setEncounters((prev) => [newEnc, ...prev]);
      setSelectedEncounterId(newEnc.encounterId);
      await loadOrdersForEncounter(newEnc.encounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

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
        await loadOrdersForEncounter(activeEncId);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical data";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  const loadOrdersForEncounter = async (encId: string) => {
    try {
      const timeline = await getEncounterTimeline(encId, 0, 100);
      const items = timeline.items || [];
      const orders = items.filter((e) =>
        ["PRESCRIPTION", "LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER"].includes(e.type)
      );
      setOrdersEntries(orders);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load orders history";
      setErrorMessage(msg);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleSelectEncounter = async (encId: string) => {
    setSelectedEncounterId(encId);
    await loadOrdersForEncounter(encId);
  };

  // --- Prescription Item Actions ---
  const handleAddRxItem = () => {
    setRxItems((prev) => [
      ...prev,
      {
        medicationDisplay: "",
        doseValue: "",
        doseUnit: "mg",
        route: "ORAL",
        frequency: "Once daily",
        duration: "5 days",
        catalogCode: "",
      },
    ]);
  };

  const handleRemoveRxItem = (index: number) => {
    if (rxItems.length === 1) return;
    setRxItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateRxItem = (index: number, field: string, val: string) => {
    setRxItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  const handleSelectCatalogMedicine = (
    index: number,
    med: MedicineSearchResult,
    inferred: { route: string; doseValue: string; doseUnit: string; catalogCode: string }
  ) => {
    setRxItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        medicationDisplay: med.name,
        catalogCode: inferred.catalogCode,
        route: inferred.route || copy[index].route,
        doseValue: inferred.doseValue || copy[index].doseValue,
        doseUnit: inferred.doseUnit || copy[index].doseUnit,
      };
      return copy;
    });
  };

  // Submit Prescription
  const handleSubmitPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("No active clinical visit selected.");
      return;
    }
    if (!isDoctor) {
      setErrorMessage("Role restriction: Only doctors can sign and prescribe medications.");
      return;
    }

    const parsedItems: PrescriptionItemDto[] = [];
    for (let i = 0; i < rxItems.length; i++) {
      const item = rxItems[i];
      if (!item.medicationDisplay.trim()) {
        setErrorMessage(`Item #${i + 1}: Medication name is required.`);
        return;
      }
      const numDose = parseFloat(item.doseValue);
      if (isNaN(numDose) || numDose <= 0) {
        setErrorMessage(`Item #${i + 1}: Dose value must be a positive number.`);
        return;
      }
      if (!item.doseUnit.trim()) {
        setErrorMessage(`Item #${i + 1}: Dose unit is required.`);
        return;
      }
      if (!item.route.trim()) {
        setErrorMessage(`Item #${i + 1}: Route is required.`);
        return;
      }

      parsedItems.push({
        itemNumber: i + 1,
        medicationDisplay: item.medicationDisplay.trim(),
        doseValue: numDose,
        doseUnit: item.doseUnit.trim(),
        route: item.route.trim().toUpperCase(),
        frequency: item.frequency.trim() || undefined,
        duration: item.duration.trim() || undefined,
        catalogCode: item.catalogCode.trim() || undefined,
      });
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const newEntry = await createClinicalEntry(selectedEncounterId, {
        type: "PRESCRIPTION",
        content: {
          items: parsedItems,
        },
      });

      setSuccessMessage(
        `Prescription successfully signed and authorized (Entry #${newEntry.entryId.slice(0, 8)}, ${parsedItems.length} item${parsedItems.length === 1 ? "" : "s"}).`
      );

      setRxItems([
        {
          medicationDisplay: "",
          doseValue: "",
          doseUnit: "mg",
          route: "ORAL",
          frequency: "Every 8 hours",
          duration: "7 days",
          catalogCode: "",
        },
      ]);

      await loadOrdersForEncounter(selectedEncounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record prescription";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Diagnostic / Procedure Requisition
  const handleSubmitDiagnostic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounterId) {
      setErrorMessage("No active clinical visit selected.");
      return;
    }
    if (!isDoctor) {
      setErrorMessage("Role restriction: Only doctors can sign and authorize diagnostic requisitions.");
      return;
    }
    if (!requestedItem.trim()) {
      setErrorMessage("Requested item / test title is required.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const newEntry = await createClinicalEntry(selectedEncounterId, {
        type: diagnosticType,
        content: {
          requestedItem: requestedItem.trim(),
          priority: priority,
          indication: indication.trim() || undefined,
          catalogCode: catalogCode.trim() || undefined,
        },
      });

      const label = diagnosticType === "LAB_ORDER" ? "Laboratory order" : diagnosticType === "IMAGING_ORDER" ? "Imaging requisition" : "Procedure order";
      setSuccessMessage(`${label} successfully signed and registered (Entry #${newEntry.entryId.slice(0, 8)}).`);

      setRequestedItem("");
      setIndication("");
      setCatalogCode("");
      setPriority("ROUTINE");

      await loadOrdersForEncounter(selectedEncounterId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register diagnostic requisition";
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

  const filteredOrders = useMemo(() => {
    if (orderHistoryFilter === "ALL") return ordersEntries;
    return ordersEntries.filter((e) => e.type === orderHistoryFilter);
  }, [ordersEntries, orderHistoryFilter]);

  const patientDisplayName =
    patient?.name ||
    (patient?.firstName || patient?.lastName
      ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
      : `Patient #${patientId}`);

  return (
    <ClinicalAppShell activeNav="directory" title="Orders & Prescriptions">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="orders"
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
        {!isDoctor && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-800">Read-Only Mode — Doctor Role Required</div>
              <div className="mt-0.5 text-amber-700 leading-relaxed">
                You are currently signed in with nurse / clinical staff credentials. In accordance with clinical governance, prescriptions, laboratory orders, and imaging requisitions must be authored and signed by a licensed doctor. You may review existing active orders below.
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
                <div className="font-bold text-emerald-800">Order Placed Successfully</div>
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

        {/* Order Requisition Switcher Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Author New Clinical Order</h3>
              <p className="text-xs text-slate-500">Sign medications, diagnostic lab orders, imaging, or procedures</p>
            </div>

            {/* Mode switch */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("PRESCRIPTION")}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === "PRESCRIPTION"
                    ? "bg-[#006a61] text-white shadow-2xs font-bold"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                <Pill className="w-3.5 h-3.5" />
                <span>Medication Prescription</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("DIAGNOSTIC")}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === "DIAGNOSTIC"
                    ? "bg-[#006a61] text-white shadow-2xs font-bold"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Diagnostics & Requisitions</span>
              </button>
            </div>
          </div>

          {/* Form 1: Medication Prescription */}
          {activeTab === "PRESCRIPTION" && (
            <form onSubmit={handleSubmitPrescription} className="space-y-4">
              <div className="space-y-3">
                {rxItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">
                        Prescription Item #{idx + 1}
                      </span>
                      {rxItems.length > 1 && isDoctor && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRxItem(idx)}
                          className="text-xs text-rose-600 hover:text-rose-800 flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                          Medication Name <span className="text-rose-500">*</span>
                        </label>
                        <MedicineSearchAutocomplete
                          value={item.medicationDisplay}
                          onChange={(val) => handleUpdateRxItem(idx, "medicationDisplay", val)}
                          onSelectMedicine={(med, inferred) => handleSelectCatalogMedicine(idx, med, inferred)}
                          disabled={!isDoctor || isSubmitting}
                          placeholder="Search medicine (e.g. Augmentin, Allegra, Paracetamol)..."
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                          Dose <span className="text-rose-500">*</span>
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            placeholder="625"
                            value={item.doseValue}
                            onChange={(e) => handleUpdateRxItem(idx, "doseValue", e.target.value)}
                            disabled={!isDoctor || isSubmitting}
                            required
                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                          />
                          <input
                            type="text"
                            value={item.doseUnit}
                            onChange={(e) => handleUpdateRxItem(idx, "doseUnit", e.target.value)}
                            disabled={!isDoctor || isSubmitting}
                            className="w-16 bg-white border border-slate-300 rounded-xl px-2 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                          Route
                        </label>
                        <select
                          value={item.route}
                          onChange={(e) => handleUpdateRxItem(idx, "route", e.target.value)}
                          disabled={!isDoctor || isSubmitting}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                        >
                          <option value="ORAL">Oral</option>
                          <option value="INTRAVENOUS">Intravenous (IV)</option>
                          <option value="SUBCUTANEOUS">Subcutaneous</option>
                          <option value="INTRAMUSCULAR">Intramuscular</option>
                          <option value="INHALATION">Inhalation</option>
                          <option value="TOPICAL">Topical</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                          Frequency
                        </label>
                        <input
                          type="text"
                          value={item.frequency}
                          onChange={(e) => handleUpdateRxItem(idx, "frequency", e.target.value)}
                          disabled={!isDoctor || isSubmitting}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                          Duration
                        </label>
                        <input
                          type="text"
                          value={item.duration}
                          onChange={(e) => handleUpdateRxItem(idx, "duration", e.target.value)}
                          disabled={!isDoctor || isSubmitting}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                {isDoctor && (
                  <button
                    type="button"
                    onClick={handleAddRxItem}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-[#006a61] hover:bg-[#eff4ff] transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Another Medication
                  </button>
                )}
              </div>

              {isDoctor && (
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedEncounterId}
                    className="px-6 py-2.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50 flex items-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-white" />
                        <span>Signing Prescription...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Sign & Authorize Prescription</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Form 2: Diagnostics & Requisitions */}
          {activeTab === "DIAGNOSTIC" && (
            <form onSubmit={handleSubmitDiagnostic} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Requisition Type
                  </label>
                  <select
                    value={diagnosticType}
                    onChange={(e) => setDiagnosticType(e.target.value as typeof diagnosticType)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  >
                    <option value="LAB_ORDER">Laboratory Diagnostic Order</option>
                    <option value="IMAGING_ORDER">Imaging & Radiology Requisition</option>
                    <option value="PROCEDURE_ORDER">Bedside / Surgical Procedure Order</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Requested Test / Exam Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Complete Blood Count (CBC) or CT Chest with Contrast"
                    value={requestedItem}
                    onChange={(e) => setRequestedItem(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Priority Rating
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as typeof priority)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  >
                    <option value="ROUTINE">Routine</option>
                    <option value="URGENT">Urgent (Within 4 hours)</option>
                    <option value="STAT">STAT (Immediate emergency)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Clinical Indication / Reason
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rule out pulmonary embolism; acute dyspnea"
                    value={indication}
                    onChange={(e) => setIndication(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006a61]"
                  />
                </div>
              </div>

              {isDoctor && (
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedEncounterId}
                    className="px-6 py-2.5 rounded-xl bg-[#006a61] hover:bg-[#005a52] text-white text-xs font-semibold shadow-xs disabled:opacity-50 flex items-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-white" />
                        <span>Submitting Requisition...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Sign & Dispatch Order</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Orders History List */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">
                Active Orders History ({ordersEntries.length})
              </h3>
              <p className="text-xs text-slate-500">Authorized orders and requisitions for this visit</p>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: "ALL", label: "All Orders" },
                { id: "PRESCRIPTION", label: "Prescriptions" },
                { id: "LAB_ORDER", label: "Labs" },
                { id: "IMAGING_ORDER", label: "Imaging" },
                { id: "PROCEDURE_ORDER", label: "Procedures" },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setOrderHistoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    orderHistoryFilter === f.id
                      ? "bg-[#006a61] text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
              <Activity className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold">No orders matching this category.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((entry) => {
                const content = typeof entry.content === "object" && entry.content !== null ? (entry.content as Record<string, unknown>) : {};

                return (
                  <div
                    key={entry.entryId}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-all text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                          entry.type === "PRESCRIPTION"
                            ? "bg-purple-100 text-purple-800 border border-purple-200"
                            : "bg-teal-50 text-[#006a61] border border-teal-200"
                        }`}>
                          {entry.type}
                        </span>
                        <span className="font-bold text-slate-800">
                          Dr. {entry.author?.staffId}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-slate-700 leading-relaxed">
                      {entry.type === "PRESCRIPTION" && Array.isArray(content.items) && (
                        <div className="space-y-1.5 pt-1">
                          {content.items.map((it: Record<string, unknown>, i: number) => (
                            <div key={i} className="bg-white p-2.5 rounded-lg border border-slate-200">
                              <strong className="text-slate-900">{String(it.medicationDisplay || "")}</strong> — {String(it.doseValue || "")} {String(it.doseUnit || "")} via {String(it.route || "")} • {String(it.frequency || "")} for {String(it.duration || "")}
                            </div>
                          ))}
                        </div>
                      )}

                      {entry.type !== "PRESCRIPTION" && (
                        <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                          <strong className="text-slate-900">{String(content.requestedItem || "")}</strong>
                          {Boolean(content.priority) && <span className="ml-2 text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">{String(content.priority)}</span>}
                          {Boolean(content.indication) && <div className="text-slate-500 text-[11px] mt-1">Indication: {String(content.indication)}</div>}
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

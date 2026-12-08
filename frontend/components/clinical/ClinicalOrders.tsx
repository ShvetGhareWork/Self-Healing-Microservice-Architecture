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
import PatientBannerStrip from "./PatientBannerStrip";
import InactivityLogout from "./InactivityLogout";
import NoActiveEncounterBanner from "./NoActiveEncounterBanner";
import DiagnosticPdfModal from "./DiagnosticPdfModal";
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
  const [labLifecycleByOrder, setLabLifecycleByOrder] = useState<
    Record<
      string,
      {
        specimen?: ClinicalEntryDto;
        result?: ClinicalEntryDto;
        pathology?: ClinicalEntryDto;
      }
    >
  >({});

  // Loading & Feedback
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Tab State: "PRESCRIPTION" | "DIAGNOSTIC"
  const [activeTab, setActiveTab] = useState<"PRESCRIPTION" | "DIAGNOSTIC">("PRESCRIPTION");
  const [orderHistoryFilter, setOrderHistoryFilter] = useState<string>("ALL");
  const [viewerDoc, setViewerDoc] = useState<{ id: string; name?: string | null } | null>(null);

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

      const lifecycleMap: Record<
        string,
        { specimen?: ClinicalEntryDto; result?: ClinicalEntryDto; pathology?: ClinicalEntryDto }
      > = {};
      for (const item of items) {
        if (!["SPECIMEN_COLLECTION", "LAB_RESULT", "PATHOLOGY_REPORT"].includes(item.type)) {
          continue;
        }
        const content = item.content as Record<string, unknown> | undefined;
        const linkedOrderId = content?.orderEntryId ? String(content.orderEntryId) : null;
        if (!linkedOrderId) continue;
        if (!lifecycleMap[linkedOrderId]) lifecycleMap[linkedOrderId] = {};
        if (item.type === "SPECIMEN_COLLECTION") lifecycleMap[linkedOrderId].specimen = item;
        if (item.type === "LAB_RESULT") lifecycleMap[linkedOrderId].result = item;
        if (item.type === "PATHOLOGY_REPORT") lifecycleMap[linkedOrderId].pathology = item;
      }
      setLabLifecycleByOrder(lifecycleMap);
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
      <div className="w-full space-y-3 font-sans text-slate-900">
        <InactivityLogout />

        {/* Top Patient Workspace Tab Navigation Bar */}
        <PatientWorkspaceTabBar
          patientId={patientId}
          activeTab="orders"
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
            Authorized Prescriber: Dr. {profile?.fullName || profile?.username || "Authenticated Physician"}
          </div>
        </div>

          {/* Zero Encounter Quick-Start Banner */}
          {encounters.length === 0 && !isLoading && (
            <NoActiveEncounterBanner
              onStartVisit={handleCreateQuickEncounter}
              isCreating={isCreatingEncounter}
              sectionName="prescriptions, diagnostic lab panels, or imaging orders"
            />
          )}

          {/* Role Restriction Banner */}
          {!isDoctor && (
            <div className="p-3 rounded-[3px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-amber-900">Read-Only Mode — Doctor Role Required</div>
                <div className="mt-0.5 text-amber-800 leading-relaxed">
                  Prescriptions, laboratory orders, and imaging requisitions must be authored and signed by a licensed doctor. You may review existing active orders below.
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
                  <div className="font-semibold text-emerald-900">Order Placed Successfully</div>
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

          {/* Order Requisition Switcher Card */}
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E7EB] pb-2.5">
              <div>
                <h3 className="font-semibold text-sm text-slate-900">Author New Clinical Order</h3>
                <p className="text-xs text-slate-500 mt-0.5">Sign medications, diagnostic lab orders, imaging, or procedures</p>
              </div>

              {/* Mode switch */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("PRESCRIPTION")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                    activeTab === "PRESCRIPTION"
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-[#F3F4F6] text-slate-700 hover:bg-[#E5E7EB] border border-[#D1D5DB]"
                  }`}
                >
                  <Pill className="w-3.5 h-3.5" />
                  <span>Medication Prescription</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("DIAGNOSTIC")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                    activeTab === "DIAGNOSTIC"
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-[#F3F4F6] text-slate-700 hover:bg-[#E5E7EB] border border-[#D1D5DB]"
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
                      className="p-3 rounded-[3px] border border-[#D1D5DB] bg-[#F9FAFB] space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">
                          Prescription Item #{idx + 1}
                        </span>
                        {rxItems.length > 1 && isDoctor && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRxItem(idx)}
                            className="text-xs text-[#DC2626] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Remove Item
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                            Medication Name <span className="text-[#DC2626]">*</span>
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
                          <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                            Dose <span className="text-[#DC2626]">*</span>
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              placeholder="625"
                              value={item.doseValue}
                              onChange={(e) => handleUpdateRxItem(idx, "doseValue", e.target.value)}
                              disabled={!isDoctor || isSubmitting}
                              required
                              className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                            />
                            <input
                              type="text"
                              value={item.doseUnit}
                              onChange={(e) => handleUpdateRxItem(idx, "doseUnit", e.target.value)}
                              disabled={!isDoctor || isSubmitting}
                              className="w-16 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                            Route
                          </label>
                          <ThemedSelect
                            value={item.route}
                            onChange={(val) => handleUpdateRxItem(idx, "route", val)}
                            disabled={!isDoctor || isSubmitting}
                            className="w-full"
                            options={[
                              { value: "ORAL", label: "Oral" },
                              { value: "INTRAVENOUS", label: "Intravenous (IV)" },
                              { value: "SUBCUTANEOUS", label: "Subcutaneous" },
                              { value: "INTRAMUSCULAR", label: "Intramuscular" },
                              { value: "INHALATION", label: "Inhalation" },
                              { value: "TOPICAL", label: "Topical" },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                            Frequency
                          </label>
                          <input
                            type="text"
                            value={item.frequency}
                            onChange={(e) => handleUpdateRxItem(idx, "frequency", e.target.value)}
                            disabled={!isDoctor || isSubmitting}
                            className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                            Duration
                          </label>
                          <input
                            type="text"
                            value={item.duration}
                            onChange={(e) => handleUpdateRxItem(idx, "duration", e.target.value)}
                            disabled={!isDoctor || isSubmitting}
                            className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  {isDoctor && (
                    <button
                      type="button"
                      onClick={handleAddRxItem}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-dashed border-[#D1D5DB] text-xs font-semibold text-[#1D4ED8] hover:bg-[#F3F4F6] transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Another Medication
                    </button>
                  )}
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
                          <span>Signing Prescription...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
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
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      Requisition Type
                    </label>
                    <ThemedSelect
                      value={diagnosticType}
                      onChange={(val) => setDiagnosticType(val as typeof diagnosticType)}
                      disabled={!isDoctor || isSubmitting}
                      options={[
                        { value: "LAB_ORDER", label: "Laboratory Diagnostic Order" },
                        { value: "IMAGING_ORDER", label: "Imaging & Radiology Requisition" },
                        { value: "PROCEDURE_ORDER", label: "Bedside / Surgical Procedure Order" },
                      ]}
                      className="w-full"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      Requested Test / Exam Title <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Complete Blood Count (CBC) or CT Chest with Contrast"
                      value={requestedItem}
                      onChange={(e) => setRequestedItem(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      required
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      Priority Rating
                    </label>
                    <ThemedSelect
                      value={priority}
                      onChange={(val) => setPriority(val as typeof priority)}
                      disabled={!isDoctor || isSubmitting}
                      options={[
                        { value: "ROUTINE", label: "Routine" },
                        { value: "URGENT", label: "Urgent (Within 4 hours)" },
                        { value: "STAT", label: "STAT (Immediate emergency)" },
                      ]}
                      className="w-full"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      Clinical Indication / Reason
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Rule out pulmonary embolism; acute dyspnea"
                      value={indication}
                      onChange={(e) => setIndication(e.target.value)}
                      disabled={!isDoctor || isSubmitting}
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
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
                          <span>Submitting Requisition...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Sign & Dispatch Order</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>

          {/* Orders History List: Table-like list with plain text filter row */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Active Orders History ({filteredOrders.length})
              </h2>

              {/* Simple text links filters */}
              <div className="flex items-center gap-1.5 text-xs text-slate-500 select-none">
                <span>Filter:</span>
                {[
                  { id: "ALL", label: "All Orders" },
                  { id: "PRESCRIPTION", label: "Prescriptions" },
                  { id: "LAB_ORDER", label: "Labs" },
                  { id: "IMAGING_ORDER", label: "Imaging" },
                  { id: "PROCEDURE_ORDER", label: "Procedures" },
                ].map((f, i, arr) => (
                  <React.Fragment key={f.id}>
                    <button
                      type="button"
                      onClick={() => setOrderHistoryFilter(f.id)}
                      className={`cursor-pointer ${
                        orderHistoryFilter === f.id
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
              {filteredOrders.length === 0 ? (
                <div className="p-3 text-xs text-slate-500">
                  No orders matching this category for this visit.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#D1D5DB] text-slate-600 font-semibold text-[11px]">
                      <th className="py-1.5 px-3 w-[150px]">Time</th>
                      <th className="py-1.5 px-3 w-[180px]">Author</th>
                      <th className="py-1.5 px-3 w-[150px]">Type</th>
                      <th className="py-1.5 px-3">Order Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredOrders.map((entry) => {
                      const authorStaff = entry.author?.staffId || "DOC-2026-0001";
                      const authorRole = entry.author?.role || "DOCTOR";
                      const isDiagnostic = ["LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER"].includes(entry.type);
                      const lifecycle = isDiagnostic ? labLifecycleByOrder[entry.entryId] : undefined;
                      const specimenStatus = (lifecycle?.specimen?.content as Record<string, unknown> | undefined)?.status;
                      const labStatus = lifecycle?.pathology
                        ? "VERIFIED"
                        : lifecycle?.result
                        ? "IN REVIEW"
                        : specimenStatus === "REJECTED"
                        ? "REJECTED"
                        : lifecycle?.specimen
                        ? "COLLECTED"
                        : isDiagnostic
                        ? "ORDERED"
                        : null;
                      const pathologyImpression = (
                        lifecycle?.pathology?.content as Record<string, unknown> | undefined
                      )?.impression as string | undefined;
                      const resultContent = lifecycle?.result?.content as Record<string, unknown> | undefined;
                      const aiSummary = resultContent?.clinicalSummary as string | undefined;
                      const docId = resultContent?.documentId ? String(resultContent.documentId) : null;
                      const docFileName = resultContent?.documentFileName
                        ? String(resultContent.documentFileName)
                        : null;
                      const hasCritical = Boolean(resultContent?.hasCriticalValue);

                      return (
                        <tr key={entry.entryId} className="hover:bg-[#F9FAFB] align-top text-slate-800">
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {formatDateTime(entry.recordedAt)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {authorStaff} ({authorRole})
                          </td>
                          <td className="py-2.5 px-3">
                            <strong className="font-bold text-slate-900 text-xs uppercase block">
                              {entry.type.replace(/_/g, " ")}
                            </strong>
                            {labStatus && (
                              <span
                                className={`mt-1 inline-block font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] border ${
                                  labStatus === "VERIFIED"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : labStatus === "REJECTED"
                                    ? "bg-red-50 text-[#DC2626] border-red-200"
                                    : labStatus === "IN REVIEW"
                                    ? "bg-blue-50 text-[#1D4ED8] border-blue-200"
                                    : "bg-[#F9FAFB] text-slate-600 border-[#D1D5DB]"
                                }`}
                              >
                                {labStatus}
                              </span>
                            )}
                            {hasCritical && (
                              <span className="mt-1 ml-1 inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border bg-red-50 text-[#DC2626] border-red-300">
                                CRITICAL
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 leading-normal space-y-1.5">
                            <ClinicalEntryContentRenderer type={entry.type} content={entry.content} />
                            {aiSummary && (
                              <div className="p-2 rounded-[3px] bg-blue-50/70 border border-blue-200 text-[11px] text-slate-800">
                                <span className="font-bold text-[#1D4ED8] uppercase text-[10px] font-mono">
                                  Patient Condition Brief:{" "}
                                </span>
                                {aiSummary}
                              </div>
                            )}
                            {pathologyImpression && (
                              <div className="p-2 rounded-[3px] bg-emerald-50 border border-emerald-200 text-[11px] text-slate-800">
                                <span className="font-bold text-emerald-800 uppercase text-[10px]">
                                  Verified Lab Impression:{" "}
                                </span>
                                {pathologyImpression}
                              </div>
                            )}
                            {docId && (
                              <div>
                                <button
                                  type="button"
                                  onClick={() => setViewerDoc({ id: docId, name: docFileName })}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[#1D4ED8] text-[11px] font-semibold cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>View / Print Soft Copy ({docFileName || "Report.pdf"})</span>
                                </button>
                              </div>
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
      </div>

      <DiagnosticPdfModal
        documentId={viewerDoc?.id || null}
        fileName={viewerDoc?.name}
        onClose={() => setViewerDoc(null)}
      />
    </ClinicalAppShell>
  );
}

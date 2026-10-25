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
import { clinicalCache, cacheKeys, draftStorage } from "@/lib/api/cache";
import { PageResponse } from "@/lib/api/clinicalApi";
import { usePatientWorkspace } from "./PatientWorkspaceContext";

interface ClinicalOrdersProps {
  patientId: string | number;
}

export default function ClinicalOrders({ patientId }: ClinicalOrdersProps) {
  const router = useRouter();
  const workspace = usePatientWorkspace();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const cachedPatient = clinicalCache.get<PatientDto>(cacheKeys.patient(patientId));
  const cachedEncounters = clinicalCache.get<PageResponse<EncounterDto>>(cacheKeys.encounters(patientId));
  const initialEncId = workspace?.selectedEncounterId || cachedEncounters?.items?.[0]?.encounterId || null;
  const cachedTimeline = initialEncId ? clinicalCache.get<PageResponse<ClinicalEntryDto>>(cacheKeys.timeline(initialEncId)) : undefined;
  const initialOrders = cachedTimeline?.items?.filter((e) =>
    ["PRESCRIPTION", "LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER"].includes(e.type)
  ) || [];

  // Patient & Encounter State
  const [localPatient, setLocalPatient] = useState<PatientDto | null>(() => cachedPatient || null);
  const [localEncounters, setLocalEncounters] = useState<EncounterDto[]>(() => cachedEncounters?.items || []);
  const [localSelectedEncounterId, setLocalSelectedEncounterId] = useState<string | null>(() => initialEncId);
  const [ordersEntries, setOrdersEntries] = useState<ClinicalEntryDto[]>(() => initialOrders);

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
      await loadOrdersForEncounter(newEnc.encounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create encounter";
      setErrorMessage(msg);
    } finally {
      setIsCreatingEncounter(false);
    }
  };

  // Load Patient & Encounters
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
        await loadOrdersForEncounter(primaryEnc.encounterId, force);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load clinical orders data";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load orders timeline
  const loadOrdersForEncounter = useCallback(async (encId: string, force = false) => {
    try {
      const timeline = await getEncounterTimeline(encId, 0, 50, force);
      const orders = (timeline.items || []).filter((e) =>
        ["PRESCRIPTION", "LAB_ORDER", "IMAGING_ORDER", "PROCEDURE_ORDER"].includes(e.type)
      );
      setOrdersEntries(orders);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    if (selectedEncounterId) {
      loadOrdersForEncounter(selectedEncounterId);
    }
  }, [selectedEncounterId, loadOrdersForEncounter]);

  // Switch encounter
  const handleSelectEncounter = async (encId: string) => {
    if (workspace) {
      workspace.setSelectedEncounterId(encId);
    } else {
      setLocalSelectedEncounterId(encId);
    }
    await loadOrdersForEncounter(encId);
  };

  // Prescription Form Helpers
  const handleAddRxItem = () => {
    setRxItems((prev) => [
      ...prev,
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
  };

  const handleRemoveRxItem = (index: number) => {
    if (rxItems.length <= 1) return;
    setRxItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateRxItem = (
    index: number,
    field: keyof (typeof rxItems)[0],
    value: string
  ) => {
    setRxItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSelectCatalogMedicine = (
    index: number,
    med: MedicineSearchResult,
    inferred?: { doseValue?: string | number; doseUnit?: string; route?: string; catalogCode?: string }
  ) => {
    setRxItems((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        medicationDisplay: med.name,
        catalogCode: inferred?.catalogCode || `MED-${med.medicineId}`,
        doseValue: inferred?.doseValue !== undefined ? String(inferred.doseValue) : next[index].doseValue,
        doseUnit: inferred?.doseUnit || next[index].doseUnit,
        route: inferred?.route || next[index].route,
      };
      return next;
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
      setErrorMessage("Role restriction: Only doctors can sign and authorize prescription orders.");
      return;
    }

    const validItems: PrescriptionItemDto[] = [];
    for (const it of rxItems) {
      if (!it.medicationDisplay.trim()) {
        setErrorMessage("Please specify a medication name for all prescription items.");
        return;
      }
      const numDose = parseFloat(it.doseValue);
      if (isNaN(numDose) || numDose <= 0) {
        setErrorMessage(`Please enter a valid numeric dose for "${it.medicationDisplay}".`);
        return;
      }
      validItems.push({
        medicationDisplay: it.medicationDisplay.trim(),
        doseValue: numDose,
        doseUnit: it.doseUnit.trim(),
        route: it.route.trim().toUpperCase(),
        frequency: it.frequency.trim(),
        duration: it.duration.trim(),
        catalogCode: it.catalogCode || undefined,
      });
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const newEntry = await createClinicalEntry(selectedEncounterId, {
        type: "PRESCRIPTION",
        content: { items: validItems },
      });

      setSuccessMessage(
        `Prescription order signed and authorized (${validItems.length} medication items).`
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

      await loadOrdersForEncounter(selectedEncounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record prescription";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Diagnostic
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
      setSuccessMessage(`${label} successfully registered and authorized.`);

      setRequestedItem("");
      setIndication("");
      setCatalogCode("");
      setPriority("ROUTINE");

      await loadOrdersForEncounter(selectedEncounterId, true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register diagnostic requisition";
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
    <div className="space-y-3 font-sans text-[13px] text-[#111827]">
      {/* Role Restriction Banner */}
        {!isDoctor && (
          <div className="p-2.5 bg-[#FFFBEB] border border-[#FCD34D] rounded-[3px] text-[#92400E] text-[12px]">
            <strong>Read-Only Mode:</strong> Prescriptions, laboratory orders, and imaging requisitions must be authorized and signed by a licensed physician. You may review existing active orders below.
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

        {/* Author New Order Panel */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
          <div className="border-b border-[#E5E7EB] pb-2">
            <h2 className="text-[14px] font-semibold text-[#111827]">
              Author Clinical Orders
            </h2>
            <p className="text-[12px] text-[#6B7280]">
              Sign pharmaceutical prescriptions, diagnostic laboratory tests, imaging, or bedside procedures.
            </p>
          </div>

          {/* Mode Switch Tabs (Flat text tabs with 2px blue underline) */}
          <div className="flex items-center gap-4 border-b border-[#D1D5DB]">
            <button
              type="button"
              onClick={() => setActiveTab("PRESCRIPTION")}
              className={`pb-2 text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === "PRESCRIPTION"
                  ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              Medication Prescription
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("DIAGNOSTIC")}
              className={`pb-2 text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === "DIAGNOSTIC"
                  ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              Diagnostics & Requisitions
            </button>
          </div>

          {/* Form 1: Medication Prescription */}
          {activeTab === "PRESCRIPTION" && (
            <form onSubmit={handleSubmitPrescription} className="space-y-3 pt-1">
              <div className="space-y-2">
                {rxItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 border border-[#E5E7EB] rounded-[3px] bg-white space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[#111827]">
                        Prescription Item #{idx + 1}
                      </span>
                      {rxItems.length > 1 && isDoctor && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRxItem(idx)}
                          className="text-[11px] text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-[#374151] mb-1">
                          Medication Name <span className="text-[#DC2626]">*</span>
                        </label>
                        <MedicineSearchAutocomplete
                          value={item.medicationDisplay}
                          onChange={(val) => handleUpdateRxItem(idx, "medicationDisplay", val)}
                          onSelectMedicine={(med, inferred) => handleSelectCatalogMedicine(idx, med, inferred)}
                          disabled={!isDoctor || isSubmitting}
                          placeholder="Search medicine (e.g. Augmentin, Paracetamol)..."
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#374151] mb-1">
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
                            className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                          />
                          <input
                            type="text"
                            value={item.doseUnit}
                            onChange={(e) => handleUpdateRxItem(idx, "doseUnit", e.target.value)}
                            disabled={!isDoctor || isSubmitting}
                            className="w-16 h-[32px] px-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#374151] mb-1">
                          Route
                        </label>
                        <select
                          value={item.route}
                          onChange={(e) => handleUpdateRxItem(idx, "route", e.target.value)}
                          disabled={!isDoctor || isSubmitting}
                          className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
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
                        <label className="block text-[11px] font-medium text-[#374151] mb-1">
                          Frequency
                        </label>
                        <input
                          type="text"
                          value={item.frequency}
                          onChange={(e) => handleUpdateRxItem(idx, "frequency", e.target.value)}
                          disabled={!isDoctor || isSubmitting}
                          className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#374151] mb-1">
                          Duration
                        </label>
                        <input
                          type="text"
                          value={item.duration}
                          onChange={(e) => handleUpdateRxItem(idx, "duration", e.target.value)}
                          disabled={!isDoctor || isSubmitting}
                          className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                {isDoctor && (
                  <button
                    type="button"
                    onClick={handleAddRxItem}
                    className="px-2.5 py-1 text-[12px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    + Add Another Medication
                  </button>
                )}
              </div>

              {isDoctor && (
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedEncounterId}
                    className="px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-[13px] rounded-[3px] shadow-none transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? "Signing Prescription..." : "Sign & Authorize Prescription"}
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Form 2: Diagnostics & Requisitions */}
          {activeTab === "DIAGNOSTIC" && (
            <form onSubmit={handleSubmitDiagnostic} className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Requisition Type
                  </label>
                  <select
                    value={diagnosticType}
                    onChange={(e) => setDiagnosticType(e.target.value as typeof diagnosticType)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  >
                    <option value="LAB_ORDER">Laboratory Diagnostic Order</option>
                    <option value="IMAGING_ORDER">Imaging & Radiology Requisition</option>
                    <option value="PROCEDURE_ORDER">Bedside / Surgical Procedure Order</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Requested Test / Exam Title <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Complete Blood Count (CBC) or CT Chest with Contrast"
                    value={requestedItem}
                    onChange={(e) => setRequestedItem(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    required
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Priority Rating
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as typeof priority)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  >
                    <option value="ROUTINE">Routine</option>
                    <option value="URGENT">Urgent (Within 4 hours)</option>
                    <option value="STAT">STAT (Immediate emergency)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Clinical Indication / Reason
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rule out pulmonary embolism; acute dyspnea"
                    value={indication}
                    onChange={(e) => setIndication(e.target.value)}
                    disabled={!isDoctor || isSubmitting}
                    className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB] disabled:bg-[#F3F4F6]"
                  />
                </div>
              </div>

              {isDoctor && (
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="submit"
                    disabled={isSubmitting || !selectedEncounterId}
                    className="px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-[13px] rounded-[3px] shadow-none transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? "Submitting..." : "Sign & Dispatch Order"}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Orders History List Panel */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 shadow-none space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
            <div>
              <h3 className="font-semibold text-[14px] text-[#111827]">
                Active Orders History ({ordersEntries.length})
              </h3>
              <p className="text-[12px] text-[#6B7280]">
                Authorized orders and requisitions for this clinical visit
              </p>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-2 overflow-x-auto text-[12px]">
              {[
                { id: "ALL", label: "All Orders" },
                { id: "PRESCRIPTION", label: "Prescriptions" },
                { id: "LAB_ORDER", label: "Labs" },
                { id: "IMAGING_ORDER", label: "Imaging" },
                { id: "PROCEDURE_ORDER", label: "Procedures" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderHistoryFilter(f.id)}
                  className={`px-2 py-0.5 rounded-[3px] transition-colors cursor-pointer ${
                    orderHistoryFilter === f.id
                      ? "bg-[#2563EB] text-white font-semibold"
                      : "bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="py-8 text-center text-[#6B7280] text-[13px]">
              No orders recorded for this category yet.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredOrders.map((entry) => {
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
                          Dr. {entry.author?.staffId || "Physician"}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {formatDateTime(entry.recordedAt)}
                      </span>
                    </div>

                    <div className="text-[#374151] pt-1">
                      {entry.type === "PRESCRIPTION" && Array.isArray(content.items) && (
                        <div className="space-y-1">
                          {content.items.map((it: Record<string, unknown>, i: number) => (
                            <div key={i} className="text-[#111827]">
                              <strong>{String(it.medicationDisplay || "")}</strong> — {String(it.doseValue || "")} {String(it.doseUnit || "")} via {String(it.route || "")} • {String(it.frequency || "")} for {String(it.duration || "")}
                            </div>
                          ))}
                        </div>
                      )}

                      {entry.type !== "PRESCRIPTION" && (
                        <div>
                          <strong className="text-[#111827]">{String(content.requestedItem || "")}</strong>
                          {Boolean(content.priority) && (
                            <span className={`ml-2 text-[11px] font-mono font-semibold ${String(content.priority) === "STAT" ? "text-[#DC2626]" : "text-[#4B5563]"}`}>
                              [{String(content.priority)}]
                            </span>
                          )}
                          {Boolean(content.indication) && (
                            <div className="text-[12px] text-[#6B7280] mt-0.5">
                              Indication: {String(content.indication)}
                            </div>
                          )}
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

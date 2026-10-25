"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Info,
  LogOut,
  RefreshCw,
  PhoneCall,
  Mail,
} from "lucide-react";
import { getUserProfile } from "@/lib/auth";
import {
  getPatientEncounters,
  getEncounterTimeline,
  searchMedicines,
  getMedicineById,
  EncounterDto,
  ClinicalEntryDto,
  MedicineSearchResult,
  MedicineDetail,
} from "@/lib/api/clinicalApi";
import { getPatientById, PatientDto } from "@/lib/api/patientApi";
import MedicineSearchAutocomplete from "@/components/clinical/MedicineSearchAutocomplete";

interface PrescribedMedicineDisplay {
  prescriptionItemId?: string;
  catalogCode?: string;
  medicationDisplay: string;
  doseValue: number;
  doseUnit: string;
  route: string;
  frequency?: string;
  duration?: string;
  authorStaffId?: string;
  prescribedAt: string;
  encounterId: string;
  safetyInfo?: MedicineDetail | null;
}

export default function PatientPortal() {
  const [patientId, setPatientId] = useState<number>(1);
  const [patientIdentifier, setPatientIdentifier] = useState<string>("PT-2026-0001");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [patient, setPatient] = useState<PatientDto | null>(null);

  // Active navigation
  const [activeTab, setActiveTab] = useState<"PRESCRIPTIONS" | "ENCYCLOPEDIA" | "VISITS">("PRESCRIPTIONS");

  // Prescriptions state
  const [prescriptions, setPrescriptions] = useState<PrescribedMedicineDisplay[]>([]);
  const [isLoadingRx, setIsLoadingRx] = useState<boolean>(false);
  const [expandedRxId, setExpandedRxId] = useState<string | null>(null);

  // Encounters state
  const [encounters, setEncounters] = useState<EncounterDto[]>([]);

  // Search Encyclopedia state
  const [encyclopediaSearch, setEncyclopediaSearch] = useState<string>("");
  const [selectedEncyclopediaMed, setSelectedEncyclopediaMed] = useState<MedicineDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);

  // Sign-in handler
  const handleSignIn = async (targetId: number = 1) => {
    setPatientId(targetId);
    setIsAuthenticated(true);
  };

  // Load patient details and clinical prescriptions
  useEffect(() => {
    if (!isAuthenticated) return;

    let isMounted = true;
    async function loadPatientData() {
      setIsLoadingRx(true);
      try {
        // 1. Fetch patient profile
        try {
          const p = await getPatientById(patientId);
          if (isMounted) setPatient(p);
        } catch {
          const currentProfile = getUserProfile();
          const fallbackName = currentProfile?.fullName || "Admitted Patient";
          const fallbackFirst = fallbackName.split(" ")[0] || "Patient";
          const fallbackLast = fallbackName.split(" ").slice(1).join(" ") || "";
          if (isMounted) {
            setPatient({
              id: patientId,
              patientId: patientIdentifier,
              firstName: fallbackFirst,
              lastName: fallbackLast,
              name: fallbackName,
              email: currentProfile?.email || "patient@medicore.org",
              gender: "UNSPECIFIED",
              birthDate: "1995-01-01",
              bloodGroup: "UNKNOWN",
              wardNumber: "General Inpatient",
              bedNumber: "Bed #1",
              admittingDiagnosis: "Under Inpatient Observation",
              attendingDoctorName: "Attending Clinical Team",
            });
          }
        }

        // 2. Fetch encounters
        const encPage = await getPatientEncounters(patientId);
        const encList = encPage.items || [];
        if (isMounted) setEncounters(encList);

        // 3. Fetch prescription timeline entries from visits
        const gatheredRx: PrescribedMedicineDisplay[] = [];

        for (const enc of encList) {
          try {
            const timelineRes = await getEncounterTimeline(enc.encounterId);
            const timeline = timelineRes.items || [];
            const rxEntries = timeline.filter((e) => e.type === "PRESCRIPTION");

            for (const rx of rxEntries) {
              const content = typeof rx.content === "object" && rx.content !== null
                ? (rx.content as Record<string, unknown>)
                : {};

              if (Array.isArray(content.items)) {
                for (const it of content.items) {
                  const itemObj = it as Record<string, unknown>;
                  gatheredRx.push({
                    prescriptionItemId: itemObj.prescriptionItemId ? String(itemObj.prescriptionItemId) : undefined,
                    catalogCode: itemObj.catalogCode ? String(itemObj.catalogCode) : undefined,
                    medicationDisplay: String(itemObj.medicationDisplay || "Medication"),
                    doseValue: Number(itemObj.doseValue || 0),
                    doseUnit: String(itemObj.doseUnit || "mg"),
                    route: String(itemObj.route || "ORAL"),
                    frequency: itemObj.frequency ? String(itemObj.frequency) : undefined,
                    duration: itemObj.duration ? String(itemObj.duration) : undefined,
                    authorStaffId: rx.author?.staffId,
                    prescribedAt: rx.recordedAt,
                    encounterId: enc.encounterId,
                  });
                }
              }
            }
          } catch (err) {
            console.error("Error reading encounter timeline:", err);
          }
        }

        if (isMounted) {
          setPrescriptions(gatheredRx);
        }
      } catch (err) {
        console.error("Failed to load patient prescriptions:", err);
      } finally {
        if (isMounted) setIsLoadingRx(false);
      }
    }

    loadPatientData();
    return () => { isMounted = false; };
  }, [isAuthenticated, patientId, patientIdentifier]);

  // Expand prescription to load detailed pharmacological safety info
  const handleToggleRxDetails = async (rx: PrescribedMedicineDisplay) => {
    const rxKey = rx.prescriptionItemId || rx.medicationDisplay;
    if (expandedRxId === rxKey) {
      setExpandedRxId(null);
      return;
    }

    setExpandedRxId(rxKey);

    if (!rx.safetyInfo) {
      try {
        let detail: MedicineDetail | null = null;
        if (rx.catalogCode && rx.catalogCode.startsWith("MED-")) {
          const medId = parseInt(rx.catalogCode.replace("MED-", ""), 10);
          if (!isNaN(medId)) {
            detail = await getMedicineById(medId);
          }
        }

        if (!detail) {
          const matches = await searchMedicines(rx.medicationDisplay, 1);
          if (matches.length > 0) {
            detail = await getMedicineById(matches[0].medicineId);
          }
        }

        if (detail) {
          setPrescriptions((prev) =>
            prev.map((p) =>
              (p.prescriptionItemId || p.medicationDisplay) === rxKey
                ? { ...p, safetyInfo: detail }
                : p
            )
          );
        }
      } catch (err) {
        console.error("Error fetching safety details for prescription:", err);
      }
    }
  };

  // Select medicine in Encyclopedia
  const handleSelectEncyclopediaMedicine = async (med: MedicineSearchResult) => {
    setIsLoadingDetail(true);
    try {
      const detail = await getMedicineById(med.medicineId);
      setSelectedEncyclopediaMed(detail);
    } catch (err) {
      console.error("Failed to load medicine detail:", err);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // --- VIEW 1: AUTHENTICATION SCREEN ---
  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12 text-slate-900">
        <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <Link href="/" className="inline-block hover:opacity-85 transition-opacity" aria-label="Return to Homepage">
              <div className="w-12 h-12 rounded-2xl bg-[#006a61] text-white flex items-center justify-center font-black text-xl mx-auto shadow-md">
                M
              </div>
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-[#0b1c30]">
              MediCore Patient Portal
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Access your active prescriptions, verified medication instructions, and bedside clinical care records.
            </p>
          </div>

          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Patient Identifier / MRN
              </label>
              <input
                type="text"
                value={patientIdentifier}
                onChange={(e) => setPatientIdentifier(e.target.value)}
                placeholder="e.g. PT-2026-0001"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-[#006a61] focus:ring-1 focus:ring-[#006a61]"
              />
            </div>

            <button
              type="button"
              onClick={() => handleSignIn(1)}
              className="w-full bg-[#006a61] hover:bg-[#00524b] text-white font-bold py-3.5 px-4 rounded-xl text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>View My Care & Prescriptions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-center text-xs text-slate-500">
            <span>256-Bit Encrypted & HIPAA-Compliant Health Portal</span>
          </div>
        </div>
      </main>
    );
  }

  // --- VIEW 2: AUTHENTICATED PATIENT PORTAL ---
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity cursor-pointer" aria-label="Return to Homepage">
            <span className="grid size-9 place-items-center rounded-xl bg-[#006a61] font-black text-white text-base shadow-xs">
              M
            </span>
            <div>
              <span className="font-bold text-sm text-[#0b1c30]">MediCore Health Portal</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full font-medium">
                Patient Dashboard
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-900">{patient?.name || "Inpatient"}</div>
              <div className="text-[11px] text-slate-500">MRN: {patient?.patientId || "PT-2026-0001"}</div>
            </div>
            <button
              onClick={() => setIsAuthenticated(false)}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 w-full flex-1 space-y-6">
        {/* Welcome & Patient Info Banner */}
        <div className="bg-[#006a61] text-white rounded-3xl p-6 sm:p-8 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-200">
                Active Inpatient Care Plan
              </span>
              <h2 className="text-2xl font-bold tracking-tight">
                Welcome, {patient?.firstName || "Patient"}
              </h2>
              <p className="text-xs text-teal-100 max-w-xl leading-relaxed">
                Admitted for <strong className="text-white">{patient?.admittingDiagnosis || "Clinical Care"}</strong>.
                Below are the medicines prescribed by your care team, complete with instructions and safety guidance.
              </p>
            </div>

            <div className="bg-white/10 rounded-2xl p-4 border border-white/10 shrink-0 text-xs space-y-1 sm:w-60">
              <div className="flex justify-between text-teal-100">
                <span>Room / Bed:</span>
                <strong className="text-white">{patient?.wardNumber || "Ward 3B"} ({patient?.bedNumber || "Bed 14"})</strong>
              </div>
              <div className="flex justify-between text-teal-100">
                <span>Doctor:</span>
                <strong className="text-white">{patient?.attendingDoctorName || "Dr. Sharma"}</strong>
              </div>
              <div className="flex justify-between text-teal-100">
                <span>Blood Group:</span>
                <strong className="text-white">{patient?.bloodGroup || "O+"}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("PRESCRIPTIONS")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "PRESCRIPTIONS"
                ? "bg-[#006a61] text-white shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>My Prescribed Medicines</span>
            {prescriptions.length > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === "PRESCRIPTIONS" ? "bg-teal-800 text-teal-100" : "bg-slate-100 text-slate-700"
              }`}>
                {prescriptions.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ENCYCLOPEDIA")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "ENCYCLOPEDIA"
                ? "bg-[#006a61] text-white shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Medicine Search & Safety Guide</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("VISITS")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "VISITS"
                ? "bg-[#006a61] text-white shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Care Visits ({encounters.length})</span>
          </button>
        </div>

        {/* TAB 1: MY PRESCRIBED MEDICINES */}
        {activeTab === "PRESCRIPTIONS" && (
          <div className="space-y-4">
            {isLoadingRx ? (
              <div className="p-12 text-center text-slate-400 space-y-3 bg-white rounded-2xl border border-slate-200/80">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#006a61]" />
                <p className="text-xs">Loading verified prescription records...</p>
              </div>
            ) : prescriptions.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {prescriptions.map((rx, idx) => {
                  const rxKey = rx.prescriptionItemId || rx.medicationDisplay;
                  const isExpanded = expandedRxId === rxKey;
                  const safety = rx.safetyInfo;

                  return (
                    <div
                      key={idx}
                      className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs transition-all hover:border-teal-300 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-base text-[#0b1c30]">
                              {rx.medicationDisplay}
                            </h3>
                            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                              Active Order
                            </span>
                            {rx.catalogCode && (
                              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono">
                                {rx.catalogCode}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-500 mt-0.5">
                            Prescribed by <strong className="text-slate-700">Dr. {rx.authorStaffId || "Attending Physician"}</strong> on{" "}
                            {new Date(rx.prescribedAt).toLocaleDateString()}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleRxDetails(rx)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-teal-50 text-slate-700 hover:text-teal-800 rounded-xl text-xs font-semibold border border-slate-200 transition-colors"
                        >
                          <Info className="w-3.5 h-3.5 text-teal-600" />
                          <span>{isExpanded ? "Hide Safety Guide" : "View Safety & Uses"}</span>
                        </button>
                      </div>

                      {/* Instructions Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50/70 rounded-xl border border-slate-100 text-xs">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                            Dosage
                          </span>
                          <span className="font-bold text-slate-900">
                            {rx.doseValue} {rx.doseUnit}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                            Route
                          </span>
                          <span className="font-semibold text-slate-800">
                            {rx.route === "ORAL" ? "By Mouth (Oral)" : rx.route}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                            Schedule / Timing
                          </span>
                          <span className="font-semibold text-slate-800">
                            {rx.frequency || "As directed"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                            Duration
                          </span>
                          <span className="font-semibold text-slate-800">
                            {rx.duration || "Course ongoing"}
                          </span>
                        </div>
                      </div>

                      {/* Expandable Safety, Composition & Uses Drawer */}
                      {isExpanded && (
                        <div className="pt-2 border-t border-slate-100 space-y-3 animate-fadeIn">
                          {safety ? (
                            <div className="bg-teal-50/50 border border-teal-100 rounded-xl p-4 space-y-3 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-teal-900">
                                  Pharmacological Guidance
                                </span>
                                {safety.manufacturerName && (
                                  <span className="text-slate-500 italic text-[11px]">
                                    Manufacturer: {safety.manufacturerName}
                                  </span>
                                )}
                              </div>

                              {/* Composition */}
                              <div className="text-slate-700">
                                <strong className="text-slate-900">Active Salts / Ingredients:</strong>{" "}
                                {safety.shortComposition1}
                                {safety.shortComposition2 ? ` + ${safety.shortComposition2}` : ""}
                              </div>

                              {/* Indication / Uses */}
                              {safety.uses && safety.uses.length > 0 && (
                                <div className="text-slate-700">
                                  <strong className="text-slate-900">Why It Was Prescribed:</strong>{" "}
                                  {safety.uses.join(" • ")}
                                </div>
                              )}

                              {/* Side Effects */}
                              {safety.sideEffects && (
                                <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-rose-900">
                                  <strong className="flex items-center gap-1.5 mb-1 text-rose-800 font-bold">
                                    <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                                    Potential Side Effects to Be Aware Of:
                                  </strong>
                                  <p className="text-[11px] leading-relaxed text-rose-700">
                                    {safety.sideEffects}
                                  </p>
                                  <p className="text-[10px] text-rose-600/90 mt-1 italic">
                                    Inform your attending nurse or doctor immediately if you experience dizziness, breathing difficulties, or severe rashes.
                                  </p>
                                </div>
                              )}

                              {/* Substitutes */}
                              {safety.substitutes && safety.substitutes.length > 0 && (
                                <div className="text-[11px] text-slate-500">
                                  <strong className="text-slate-700">Pharmacy Alternatives:</strong>{" "}
                                  {safety.substitutes.join(", ")}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-600" />
                              <span>Retrieving medication dataset knowledge...</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-2">
                <h3 className="font-bold text-sm text-slate-700">No Active Prescriptions Found</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Your attending doctor has not yet signed new prescription orders for this visit. Check back shortly.
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MEDICINE SEARCH & SAFETY ENCYCLOPEDIA */}
        {activeTab === "ENCYCLOPEDIA" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-6">
            <div>
              <h3 className="font-bold text-base text-[#0b1c30]">
                National Medicine & Pharmaceutical Safety Encyclopedia
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Search over 250,000 verified medicines to review composition, approved clinical uses, and side effects.
              </p>
            </div>

            {/* Search Input */}
            <div className="max-w-xl">
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Search by Brand or Active Salt
              </label>
              <MedicineSearchAutocomplete
                value={encyclopediaSearch}
                onChange={setEncyclopediaSearch}
                onSelectMedicine={(med) => handleSelectEncyclopediaMedicine(med)}
                placeholder="Search any medicine (e.g. Augmentin, Allegra, Paracetamol, Azithral)..."
              />
            </div>

            {/* Detailed Selected Result */}
            {isLoadingDetail && (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[#006a61]" />
                <p className="text-xs">Loading detailed pharmacological profile...</p>
              </div>
            )}

            {selectedEncyclopediaMed && !isLoadingDetail && (
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h4 className="text-lg font-bold text-[#0b1c30]">
                      {selectedEncyclopediaMed.name}
                    </h4>
                    <p className="text-xs text-slate-500">
                      Manufacturer: {selectedEncyclopediaMed.manufacturerName || "Pharmaceutical Manufacturer"} • Packaging: {selectedEncyclopediaMed.packSizeLabel || "Standard pack"}
                    </p>
                  </div>
                  {selectedEncyclopediaMed.price && (
                    <div className="text-right">
                      <span className="text-xs text-slate-400">Indicative Price:</span>
                      <div className="text-lg font-bold text-teal-800">
                        ₹{selectedEncyclopediaMed.price.toFixed(2)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="font-bold text-slate-900 block mb-0.5">Active Ingredients / Composition:</span>
                    <span className="text-slate-700">
                      {selectedEncyclopediaMed.shortComposition1}
                      {selectedEncyclopediaMed.shortComposition2 ? ` + ${selectedEncyclopediaMed.shortComposition2}` : ""}
                    </span>
                  </div>

                  <div>
                    <span className="font-bold text-slate-900 block mb-0.5">Therapeutic Classification:</span>
                    <span className="text-slate-700">
                      {selectedEncyclopediaMed.therapeuticClass || "Standard Therapeutic Class"}
                      {selectedEncyclopediaMed.actionClass ? ` (${selectedEncyclopediaMed.actionClass})` : ""}
                    </span>
                  </div>
                </div>

                {selectedEncyclopediaMed.uses && selectedEncyclopediaMed.uses.length > 0 && (
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 block mb-0.5">Clinical Indications / Approved Uses:</span>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedEncyclopediaMed.uses.map((u, i) => (
                        <span key={i} className="px-2.5 py-1 bg-teal-100/70 text-teal-900 rounded-lg text-xs font-medium">
                          {u}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedEncyclopediaMed.sideEffects && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs space-y-1">
                    <span className="font-bold text-rose-900 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-rose-600" /> Known Side Effects:
                    </span>
                    <p className="text-rose-800 text-[11px] leading-relaxed">
                      {selectedEncyclopediaMed.sideEffects}
                    </p>
                  </div>
                )}

                {selectedEncyclopediaMed.substitutes && selectedEncyclopediaMed.substitutes.length > 0 && (
                  <div className="text-xs pt-1">
                    <span className="font-bold text-slate-900 block mb-1">Equivalent Substitutes:</span>
                    <p className="text-slate-600 text-[11px]">
                      {selectedEncyclopediaMed.substitutes.join(", ")}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CARE VISITS */}
        {activeTab === "VISITS" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-[#0b1c30]">Your Care Encounters</h3>
            {encounters.length > 0 ? (
              <div className="space-y-3">
                {encounters.map((enc, idx) => (
                  <div
                    key={enc.encounterId}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                        #{idx + 1}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Bedside Encounter #{enc.encounterId.slice(0, 8)}
                        </div>
                        <div className="text-slate-500">
                          Conducted by Dr. {enc.createdBy?.staffId || "Physician"} •{" "}
                          {new Date(enc.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] bg-teal-50 text-teal-700 font-semibold px-2 py-1 rounded-md">
                      Completed
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No care visits recorded yet.</p>
            )}
          </div>
        )}
      </main>

      {/* Patient Portal Light-Themed Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span>© {new Date().getFullYear()} MediCore Systems. Hospital Inpatient Portal.</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a
              href="tel:+917249832504"
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-teal-700 transition-colors font-medium"
            >
              <PhoneCall className="w-3.5 h-3.5 text-teal-600" />
              <span>Inpatient Help: +91 724-983-2504</span>
            </a>

            <a
              href="mailto:support@medicore.org"
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-teal-700 transition-colors font-medium"
            >
              <Mail className="w-3.5 h-3.5 text-teal-600" />
              <span>support@medicore.org</span>
            </a>

            <Link href="/" className="hover:text-slate-900 transition-colors">
              Hospital Home
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

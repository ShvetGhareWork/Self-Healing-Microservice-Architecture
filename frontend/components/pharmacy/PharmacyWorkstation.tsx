"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearAuthSession, getUserProfile, UserProfile } from "@/lib/auth";
import { ehrTokens } from "@/lib/ehrTokens";
import InactivityLogout from "../clinical/InactivityLogout";
import ClinicalAlertBell from "../clinical/ClinicalAlertBell";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

interface PharmacyWorklistItem {
  prescriptionItemId: string;
  prescriptionEntryId: string;
  encounterId: string;
  patientId: number | null;
  prescribedByStaffId: string;
  prescribedAt: string;
  medicationDisplay: string;
  catalogCode: string | null;
  doseValue: number;
  doseUnit: string;
  route: string;
  frequency: string;
  duration: string;
  matchedCatalogMedicineId: number | null;
  matchedCatalogName: string | null;
  unitPrice: number | null;
  packSizeLabel: string | null;
  discontinued: boolean;
  dispensationStatus: "PENDING" | "DISPENSED" | string;
  dispensationId: string | null;
  quantityDispensed: number | null;
  batchNumber: string | null;
  dispensedByStaffId: string | null;
  dispensedAt: string | null;
  dispensationNotes: string | null;
  nurseAdministrationCount: number;
  lastAdministeredAt: string | null;
}

interface CatalogMedicine {
  medicineId: number;
  name: string;
  price: number | null;
  manufacturerName: string | null;
  packSizeLabel: string | null;
  shortComposition1: string | null;
  isDiscontinued: boolean | null;
}

type PharmacyTab = "pending" | "dispensed" | "catalog";

export default function PharmacyWorkstation() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<PharmacyTab>("pending");
  const [items, setItems] = useState<PharmacyWorklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Dispense modal state
  const [selectedItem, setSelectedItem] = useState<PharmacyWorklistItem | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [batchNumber, setBatchNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Catalog lookup state
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<CatalogMedicine[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const getToken = () =>
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const loadWorklist = useCallback(async () => {
    const token = getToken();
    if (!token) {
      router.push("/clinical/login");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/clinical/v1/pharmacy/worklist`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        throw new Error(`Worklist request failed (HTTP ${res.status})`);
      }
      const data: PharmacyWorklistItem[] = await res.json();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load pharmacy worklist");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadWorklist();
  }, [loadWorklist]);

  const searchCatalog = async (q: string) => {
    const token = getToken();
    if (!token || q.trim().length < 2) {
      setCatalogResults([]);
      return;
    }
    setCatalogLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/clinical/v1/medicines/search?q=${encodeURIComponent(q.trim())}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        setCatalogResults(await res.json());
      }
    } finally {
      setCatalogLoading(false);
    }
  };

  const handleOpenDispense = (item: PharmacyWorklistItem) => {
    setSelectedItem(item);
    setQuantity("1");
    setBatchNumber(`BCH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    setNotes("");
  };

  const handleDispenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    const token = getToken();
    if (!token) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/clinical/v1/pharmacy/dispense`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prescriptionItemId: selectedItem.prescriptionItemId,
          medicineCatalogId: selectedItem.matchedCatalogMedicineId,
          quantityDispensed: Math.max(1, parseInt(quantity, 10) || 1),
          batchNumber: batchNumber.trim() || undefined,
          dispensationNotes: notes.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Dispense failed (HTTP ${res.status})`);
      }
      setSelectedItem(null);
      await loadWorklist();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to dispense medication");
    } finally {
      setSubmitting(false);
    }
  };

  const pendingItems = useMemo(
    () => items.filter((i) => i.dispensationStatus !== "DISPENSED"),
    [items]
  );
  const dispensedItems = useMemo(
    () => items.filter((i) => i.dispensationStatus === "DISPENSED"),
    [items]
  );

  const visibleItems = useMemo(() => {
    const base = activeTab === "pending" ? pendingItems : dispensedItems;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (i) =>
        i.medicationDisplay.toLowerCase().includes(q) ||
        (i.prescribedByStaffId || "").toLowerCase().includes(q) ||
        String(i.patientId ?? "").includes(q) ||
        (i.batchNumber || "").toLowerCase().includes(q)
    );
  }, [activeTab, pendingItems, dispensedItems, search]);

  const displayName = profile?.fullName || profile?.username || "Pharmacist";
  const staffId = profile?.staffId || "PHM-2026";
  const primaryRole = profile?.roles?.[0] || "PHARMACIST";

  const handleLogout = () => {
    clearAuthSession();
    router.push("/clinical/login");
  };

  return (
    <div
      className="min-h-screen text-slate-900 font-sans antialiased"
      style={{
        backgroundColor: ehrTokens.colors.pageBg,
        fontFamily: ehrTokens.typography.fontSans,
        fontSize: ehrTokens.typography.fontSizeBody,
      }}
    >
      <InactivityLogout />

      {/* Header */}
      <header className="bg-white border-b border-[#D1D5DB] px-4 py-2 flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <Link
            href="/pharmacy"
            className="font-bold text-slate-900 hover:text-[#1D4ED8] tracking-tight"
          >
            MEDICORE EHR
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-normal">
            Pharmacy &amp; eMAR Workstation
          </span>
          <span className="hidden sm:inline-block font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] border border-[#D1D5DB] text-slate-700">
            {primaryRole.replace("_", " ")}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ClinicalAlertBell />
          <span className="text-slate-300">|</span>
          <span className="text-slate-800 font-medium">
            {displayName}{" "}
            <span className="font-mono text-slate-500 text-[11px]">[{staffId}]</span>
          </span>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={handleLogout}
            className="text-[#1D4ED8] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium"
          >
            Log out
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-[#D1D5DB] px-4 select-none">
        <div className="flex items-center gap-6 max-w-[1700px] mx-auto">
          {[
            { id: "pending" as PharmacyTab, label: "Pending Dispensation Queue", count: pendingItems.length },
            { id: "dispensed" as PharmacyTab, label: "Dispensed & Nurse eMAR Tracking", count: dispensedItems.length },
            { id: "catalog" as PharmacyTab, label: "Medicine Catalog Lookup" },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 text-[13px] whitespace-nowrap flex items-center gap-1.5 cursor-pointer bg-transparent border-x-0 border-t-0 ${
                  isActive
                    ? "text-[#1D4ED8] font-semibold border-b-2 border-[#1D4ED8] -mb-[1px]"
                    : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`font-mono text-[10px] px-1.5 rounded-[2px] border ${
                      isActive
                        ? "bg-blue-50 text-[#1D4ED8] border-blue-200"
                        : "bg-[#F9FAFB] text-slate-500 border-[#E5E7EB]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="w-full px-4 py-3 max-w-[1700px] mx-auto space-y-3">
        {error && (
          <div className="bg-red-50 border border-red-300 text-red-800 px-3 py-2 rounded-[2px] text-xs flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-red-700 font-bold bg-transparent border-none cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {activeTab !== "catalog" ? (
          <div className="bg-white border border-[#D1D5DB] rounded-[2px]">
            <div className="px-4 py-3 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  {activeTab === "pending"
                    ? "Inpatient & Outpatient Prescription Dispensation Queue"
                    : "Dispensed Medications & Nurse eMAR Administration Status"}
                </h1>
                <p className="text-xs text-slate-500">
                  Links physician PRESCRIPTION orders to MedicineCatalog stock and nurse MEDICATION_ADMINISTRATION records.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search medication, patient ID, prescriber, batch..."
                  className="border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 text-xs w-72 focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={loadWorklist}
                  className="px-3 py-1.5 border border-[#D1D5DB] bg-[#F9FAFB] hover:bg-slate-100 rounded-[2px] text-xs font-medium cursor-pointer"
                >
                  Refresh
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] uppercase text-slate-600">
                    <th className="py-2 px-3">Patient</th>
                    <th className="py-2 px-3">Prescribed Medication</th>
                    <th className="py-2 px-3">Regimen</th>
                    <th className="py-2 px-3">Catalog Match</th>
                    <th className="py-2 px-3">Prescriber</th>
                    <th className="py-2 px-3">Dispensation</th>
                    <th className="py-2 px-3">Nurse eMAR</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        Loading pharmacy worklist...
                      </td>
                    </tr>
                  ) : visibleItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        No prescriptions in this queue.
                      </td>
                    </tr>
                  ) : (
                    visibleItems.map((item) => (
                      <tr key={item.prescriptionItemId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                          {item.patientId != null ? `PT-${item.patientId}` : "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">
                            {item.medicationDisplay}
                          </div>
                          {item.discontinued && (
                            <span className="inline-block mt-0.5 font-mono text-[10px] px-1 py-0.2 bg-red-100 text-red-800 border border-red-300 rounded-[2px]">
                              DISCONTINUED IN CATALOG
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {item.doseValue} {item.doseUnit} · {item.route} · {item.frequency} ({item.duration})
                        </td>
                        <td className="py-2.5 px-3">
                          {item.matchedCatalogName ? (
                            <div>
                              <div className="text-slate-800 font-medium">{item.matchedCatalogName}</div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {item.packSizeLabel || "Standard Pack"}
                                {item.unitPrice != null ? ` · ₹${item.unitPrice}` : ""}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">Unmapped</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {item.prescribedByStaffId}
                        </td>
                        <td className="py-2.5 px-3">
                          {item.dispensationStatus === "DISPENSED" ? (
                            <div>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-emerald-50 text-emerald-800 border border-emerald-300">
                                DISPENSED (x{item.quantityDispensed})
                              </span>
                              <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                                {item.batchNumber} · {item.dispensedByStaffId}
                              </div>
                            </div>
                          ) : (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-800 border border-amber-300">
                              PENDING
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono text-[11px] text-slate-700">
                            {item.nurseAdministrationCount} dose(s) given
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {item.dispensationStatus !== "DISPENSED" ? (
                            <button
                              type="button"
                              onClick={() => handleOpenDispense(item)}
                              className="px-2.5 py-1 bg-[#1D4ED8] hover:bg-blue-700 text-white rounded-[2px] text-xs font-medium cursor-pointer"
                            >
                              Dispense
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-mono">
                              Completed
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase">
                  MedicineCatalog Formulary Search
                </h2>
                <p className="text-xs text-slate-500">
                  Search 250,000+ indexed formulary medications for composition, pack size, and pricing.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={catalogQuery}
                  onChange={(e) => {
                    setCatalogQuery(e.target.value);
                    searchCatalog(e.target.value);
                  }}
                  placeholder="Type at least 2 characters (e.g. Augmentin, Paracetamol)..."
                  className="border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 text-xs w-80 focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E5E7EB]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] uppercase text-slate-600">
                    <th className="py-2 px-3">ID</th>
                    <th className="py-2 px-3">Medicine Name</th>
                    <th className="py-2 px-3">Composition</th>
                    <th className="py-2 px-3">Manufacturer</th>
                    <th className="py-2 px-3">Pack Size</th>
                    <th className="py-2 px-3">Price</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {catalogLoading ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500">
                        Searching catalog...
                      </td>
                    </tr>
                  ) : catalogResults.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500">
                        Enter a medicine name above to inspect formulary stock details.
                      </td>
                    </tr>
                  ) : (
                    catalogResults.map((m) => (
                      <tr key={m.medicineId} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-slate-500">{m.medicineId}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900">{m.name}</td>
                        <td className="py-2 px-3 text-slate-600">{m.shortComposition1 || "—"}</td>
                        <td className="py-2 px-3 text-slate-600">{m.manufacturerName || "—"}</td>
                        <td className="py-2 px-3 text-slate-600">{m.packSizeLabel || "—"}</td>
                        <td className="py-2 px-3 font-mono text-slate-800">
                          {m.price != null ? `₹${m.price}` : "—"}
                        </td>
                        <td className="py-2 px-3">
                          {m.isDiscontinued ? (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-red-50 text-red-700 border border-red-200">
                              DISCONTINUED
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ACTIVE
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Dispense Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleDispenseSubmit}
            className="bg-white border border-[#D1D5DB] rounded-[3px] shadow-xl w-full max-w-md p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <h3 className="font-bold text-slate-900 text-sm">
                Dispense Medication
              </h3>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="text-slate-400 hover:text-slate-700 bg-transparent border-none cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#F9FAFB] border border-[#E5E7EB] p-2.5 rounded-[2px] space-y-1">
              <div className="font-semibold text-slate-900">
                {selectedItem.medicationDisplay}
              </div>
              <div className="text-slate-600">
                Patient PT-{selectedItem.patientId ?? "?"} · {selectedItem.doseValue}{" "}
                {selectedItem.doseUnit} · {selectedItem.route} · {selectedItem.frequency}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Quantity Dispensed
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Lot / Batch Number
                </label>
                <input
                  type="text"
                  required
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pharmacist Counseling / Verification Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Allergy check passed, dispensed to ward nurse..."
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-3 py-1.5 border border-[#D1D5DB] bg-white rounded-[2px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] font-medium cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Recording..." : "Confirm Dispensation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect, useRef } from "react";
import { searchMedicines, MedicineSearchResult } from "@/lib/api/clinicalApi";
import { Search, Loader2, Pill, AlertTriangle, Check, X, ShieldAlert } from "lucide-react";

interface MedicineSearchAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelectMedicine: (
    medicine: MedicineSearchResult,
    inferred: {
      route: string;
      doseValue: string;
      doseUnit: string;
      catalogCode: string;
    }
  ) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function inferPrescriptionDefaults(medicine: MedicineSearchResult): {
  route: string;
  doseValue: string;
  doseUnit: string;
  catalogCode: string;
} {
  const nameLower = (medicine.name || "").toLowerCase();
  const packLower = (medicine.packSizeLabel || "").toLowerCase();
  const comp = (medicine.shortComposition1 || "").toLowerCase();

  // Inferred Route
  let route = "ORAL";
  if (nameLower.includes("injection") || nameLower.includes("inj") || packLower.includes("vial") || packLower.includes("ampoule")) {
    route = "INTRAVENOUS";
  } else if (nameLower.includes("cream") || nameLower.includes("ointment") || nameLower.includes("gel") || nameLower.includes("lotion")) {
    route = "TOPICAL";
  } else if (nameLower.includes("inhaler") || nameLower.includes("respule") || nameLower.includes("rotacap")) {
    route = "INHALATION";
  } else if (nameLower.includes("drop") || nameLower.includes("eye") || nameLower.includes("ear") || nameLower.includes("nasal")) {
    route = "TOPICAL";
  }

  // Inferred Dose & Unit from name or composition
  let doseValue = "";
  let doseUnit = "mg";

  const doseMatch = nameLower.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g|ml|iu)/i) ||
                    comp.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g|ml|iu)/i);

  if (doseMatch) {
    doseValue = doseMatch[1];
    doseUnit = doseMatch[2].toLowerCase();
    if (doseUnit === "gm") doseUnit = "g";
  } else {
    // If just a standalone number is present in name (e.g., "Augmentin 625")
    const numOnlyMatch = nameLower.match(/\b(\d{2,4})\b/);
    if (numOnlyMatch) {
      doseValue = numOnlyMatch[1];
      doseUnit = "mg";
    }
  }

  return {
    route,
    doseValue,
    doseUnit,
    catalogCode: `MED-${medicine.medicineId}`,
  };
}

export default function MedicineSearchAutocomplete({
  value,
  onChange,
  onSelectMedicine,
  disabled = false,
  placeholder = "Search 250,000+ medicines (e.g. Augmentin, Paracetamol)...",
}: MedicineSearchAutocompleteProps) {
  const [searchTerm, setSearchTerm] = useState(value);
  const [results, setResults] = useState<MedicineSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMed, setSelectedMed] = useState<MedicineSearchResult | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Sync incoming value
  useEffect(() => {
    setSearchTerm(value);
  }, [value]);

  // Handle outside click to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced Search
  useEffect(() => {
    if (!isOpen || !searchTerm || searchTerm.trim().length < 2) {
      setResults([]);
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const matches = await searchMedicines(searchTerm.trim(), 12);
        setResults(matches);
      } catch (err) {
        console.error("Medicine search failed:", err);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchTerm, isOpen]);

  const handleSelect = (med: MedicineSearchResult) => {
    setSelectedMed(med);
    setSearchTerm(med.name);
    onChange(med.name);
    setIsOpen(false);

    const inferred = inferPrescriptionDefaults(med);
    onSelectMedicine(med, inferred);
  };

  const handleClear = () => {
    setSelectedMed(null);
    setSearchTerm("");
    onChange("");
    setResults([]);
    setIsOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            onChange(e.target.value);
            setIsOpen(true);
            if (selectedMed && selectedMed.name !== e.target.value) {
              setSelectedMed(null);
            }
          }}
          onFocus={() => {
            if (searchTerm.trim().length >= 2) {
              setIsOpen(true);
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full bg-white border border-[#D1D5DB] rounded-[3px] pl-8 pr-7 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] transition-colors"
        />

        <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
        </div>

        {searchTerm && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-[2px] hover:bg-slate-100 transition-colors cursor-pointer"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Selected Medicine Pill Badge */}
      {selectedMed && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700 bg-blue-50 border border-blue-200 rounded-[3px] px-2.5 py-1">
          <span className="font-semibold text-[#1D4ED8] flex items-center gap-1">
            <Pill className="w-3 h-3 text-[#1D4ED8]" />
            Catalog #{selectedMed.medicineId}
          </span>
          {selectedMed.shortComposition1 && (
            <span className="text-slate-600">
              • <strong className="text-slate-800">{selectedMed.shortComposition1}</strong>
              {selectedMed.shortComposition2 ? ` + ${selectedMed.shortComposition2}` : ""}
            </span>
          )}
          {selectedMed.manufacturerName && (
            <span className="text-slate-500 italic hidden sm:inline">
              • {selectedMed.manufacturerName}
            </span>
          )}
          {selectedMed.isDiscontinued && (
            <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-100 font-bold px-1.5 py-0.2 rounded-[2px] text-[10px]">
              <AlertTriangle className="w-2.5 h-2.5" /> Discontinued
            </span>
          )}
          {selectedMed.habitForming && (
            <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-100 font-bold px-1.5 py-0.2 rounded-[2px] text-[10px]">
              <ShieldAlert className="w-2.5 h-2.5" /> Controlled/Habit-Forming
            </span>
          )}
        </div>
      )}

      {/* Autocomplete Dropdown */}
      {isOpen && results.length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1 max-h-72 overflow-y-auto bg-white rounded-[3px] border border-[#D1D5DB] shadow-lg divide-y divide-slate-100">
          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50 sticky top-0 flex justify-between items-center border-b border-[#D1D5DB]">
            <span>Verified Medicine Dataset ({results.length} matches)</span>
            <span className="text-[#1D4ED8] lowercase font-normal">Click to auto-fill details</span>
          </div>
          {results.map((med) => {
            const isMatch = selectedMed?.medicineId === med.medicineId;
            return (
              <button
                key={med.medicineId}
                type="button"
                onClick={() => handleSelect(med)}
                className={`w-full text-left px-3 py-2 hover:bg-blue-50/70 transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                  isMatch ? "bg-blue-50/80" : ""
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-slate-900 truncate">
                      {med.name}
                    </span>
                    {med.isDiscontinued && (
                      <span className="shrink-0 text-[10px] bg-rose-100 text-rose-700 font-bold px-1.5 py-0.2 rounded-[2px]">
                        Discontinued
                      </span>
                    )}
                    {med.habitForming && (
                      <span className="shrink-0 text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded-[2px]">
                        Habit Forming
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-500 truncate">
                    {med.shortComposition1}
                    {med.shortComposition2 ? ` + ${med.shortComposition2}` : ""}
                  </div>

                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="truncate">{med.manufacturerName || "Generic"}</span>
                    {med.packSizeLabel && <span>• {med.packSizeLabel}</span>}
                    {med.therapeuticClass && (
                      <span className="bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-[2px]">
                        {med.therapeuticClass}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {med.price && (
                    <div className="text-xs font-bold text-slate-900">
                      ₹{med.price.toFixed(2)}
                    </div>
                  )}
                  {isMatch && (
                    <span className="text-[#1D4ED8] flex items-center justify-end text-xs font-semibold gap-0.5">
                      <Check className="w-3.5 h-3.5" /> Selected
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* No results message */}
      {isOpen && searchTerm.trim().length >= 2 && !isLoading && results.length === 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1 p-2.5 bg-white rounded-[3px] border border-[#D1D5DB] shadow-md text-xs text-slate-600 flex items-center justify-between">
          <span>No matching catalog medicines found for &quot;{searchTerm}&quot;.</span>
          <span className="text-[11px] text-slate-400 italic">Custom medication name will be used.</span>
        </div>
      )}
    </div>
  );
}

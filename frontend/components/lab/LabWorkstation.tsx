"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  createClinicalEntry,
  DiagnosticPdfUploadResponse,
  DiagnosticWorklistItemDto,
  getDiagnosticWorklist,
  uploadDiagnosticPdf,
} from "@/lib/api/clinicalApi";
import { getUserProfile, UserProfile } from "@/lib/auth";
import LabWorkstationShell, { LabTabId } from "./LabWorkstationShell";
import DiagnosticPdfModal from "@/components/clinical/DiagnosticPdfModal";
import ThemedSelect from "@/components/ui/ThemedSelect";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FlaskConical,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TestTube,
  Trash2,
  Upload,
  X,
} from "lucide-react";

interface LabAnalyteRow {
  parameter: string;
  value: string;
  unit: string;
  referenceRange: string;
  flag: "NORMAL" | "LOW" | "HIGH" | "CRITICAL";
}

const PANEL_PRESETS: Record<string, LabAnalyteRow[]> = {
  CBC: [
    { parameter: "WBC Count", value: "", unit: "x10^3/uL", referenceRange: "4.5 - 11.0", flag: "NORMAL" },
    { parameter: "Hemoglobin", value: "", unit: "g/dL", referenceRange: "12.0 - 17.5", flag: "NORMAL" },
    { parameter: "Platelets", value: "", unit: "x10^3/uL", referenceRange: "150 - 450", flag: "NORMAL" },
  ],
  BMP: [
    { parameter: "Sodium (Na+)", value: "", unit: "mmol/L", referenceRange: "136 - 145", flag: "NORMAL" },
    { parameter: "Potassium (K+)", value: "", unit: "mmol/L", referenceRange: "3.5 - 5.1", flag: "NORMAL" },
    { parameter: "Creatinine", value: "", unit: "mg/dL", referenceRange: "0.7 - 1.3", flag: "NORMAL" },
    { parameter: "Glucose", value: "", unit: "mg/dL", referenceRange: "70 - 99", flag: "NORMAL" },
  ],
};

function formatDateTime(iso?: string | null): string {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function generateAccessionId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ACC-${y}${m}${d}-${rand}`;
}

export default function LabWorkstation() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<LabTabId>("queue");
  const [worklist, setWorklist] = useState<DiagnosticWorklistItemDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [kindFilter, setKindFilter] = useState<string>("ALL");

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Active drawer / modal target order
  const [selectedOrder, setSelectedOrder] = useState<DiagnosticWorklistItemDto | null>(null);

  // Specimen Collection Form State
  const [specimenMode, setSpecimenMode] = useState<"COLLECTED" | "REJECTED">("COLLECTED");
  const [accessionId, setAccessionId] = useState<string>("");
  const [specimenType, setSpecimenType] = useState<string>("Whole Blood (EDTA)");
  const [collectionNotes, setCollectionNotes] = useState<string>("");

  // Bench Result Entry State
  const [analytes, setAnalytes] = useState<LabAnalyteRow[]>([
    { parameter: "", value: "", unit: "", referenceRange: "", flag: "NORMAL" },
  ]);
  const [instrumentId, setInstrumentId] = useState<string>("ANALYZER-DXH900");
  const [benchNotes, setBenchNotes] = useState<string>("");
  const [isUploadingPdf, setIsUploadingPdf] = useState<boolean>(false);
  const [uploadedDoc, setUploadedDoc] = useState<DiagnosticPdfUploadResponse | null>(null);

  // PDF Modal Viewer State
  const [viewerDoc, setViewerDoc] = useState<{ id: string; name?: string | null } | null>(null);

  // Pathologist Verification State
  const [impression, setImpression] = useState<string>("");
  const [clinicalCorrelation, setClinicalCorrelation] = useState<string>("");

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const isPathologist = useMemo(() => {
    return profile?.roles?.some((r) => ["PATHOLOGIST", "DOCTOR", "ADMIN", "ADMINISTRATIVE"].includes(r)) || false;
  }, [profile]);

  const loadWorklist = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const items = await getDiagnosticWorklist();
      setWorklist(Array.isArray(items) ? items : []);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to load laboratory worklist");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorklist();
  }, [loadWorklist]);

  const counts = useMemo(() => {
    return {
      queue: worklist.filter((i) => i.status === "ORDERED" || i.status === "REJECTED").length,
      bench: worklist.filter((i) => i.status === "COLLECTED").length,
      verify: worklist.filter((i) => i.status === "RESULT_PENDING_REVIEW").length,
      archive: worklist.filter((i) => i.status === "VERIFIED").length,
    };
  }, [worklist]);

  const filteredItems = useMemo(() => {
    return worklist.filter((item) => {
      if (activeTab === "queue" && item.status !== "ORDERED" && item.status !== "REJECTED") return false;
      if (activeTab === "bench" && item.status !== "COLLECTED") return false;
      if (activeTab === "verify" && item.status !== "RESULT_PENDING_REVIEW") return false;
      if (activeTab === "archive" && item.status !== "VERIFIED") return false;

      if (priorityFilter !== "ALL" && item.priority !== priorityFilter) return false;
      if (kindFilter !== "ALL" && item.orderKind !== kindFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const haystack = [
          item.requestedItem,
          item.indication || "",
          item.orderedBy?.staffId || "",
          String(item.patientId || ""),
          item.orderEntryId,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [worklist, activeTab, priorityFilter, kindFilter, searchQuery]);

  const openOrderAction = (item: DiagnosticWorklistItemDto) => {
    setSelectedOrder(item);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (item.status === "ORDERED" || item.status === "REJECTED") {
      setSpecimenMode("COLLECTED");
      setAccessionId(generateAccessionId());
      setSpecimenType(item.orderKind === "IMAGING" ? "Radiology Study" : "Whole Blood (EDTA)");
      setCollectionNotes("");
    } else if (item.status === "COLLECTED") {
      const upperName = item.requestedItem.toUpperCase();
      if (upperName.includes("CBC") || upperName.includes("BLOOD COUNT")) {
        setAnalytes(PANEL_PRESETS.CBC.map((r) => ({ ...r })));
      } else if (upperName.includes("BMP") || upperName.includes("METABOLIC")) {
        setAnalytes(PANEL_PRESETS.BMP.map((r) => ({ ...r })));
      } else {
        setAnalytes([
          { parameter: item.requestedItem, value: "", unit: "", referenceRange: "", flag: "NORMAL" },
        ]);
      }
      setBenchNotes("");
      setUploadedDoc(null);
    } else if (item.status === "RESULT_PENDING_REVIEW") {
      const resContent = item.resultEntry?.content as Record<string, unknown> | undefined;
      setImpression(resContent?.extractedImpression ? String(resContent.extractedImpression) : "");
      setClinicalCorrelation(resContent?.clinicalSummary ? String(resContent.clinicalSummary) : "");
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedOrder) return;
    setIsUploadingPdf(true);
    setErrorMessage(null);
    try {
      const res = await uploadDiagnosticPdf(selectedOrder.orderEntryId, file);
      setUploadedDoc(res);
      if (res.analytes && res.analytes.length > 0) {
        setAnalytes(
          res.analytes.map((a) => ({
            parameter: a.parameter,
            value: a.value,
            unit: a.unit || "",
            referenceRange: a.referenceRange || "",
            flag: (a.flag as LabAnalyteRow["flag"]) || "NORMAL",
          }))
        );
      }
      if (res.clinicalSummary) {
        setBenchNotes(res.clinicalSummary);
      }
      setSuccessMessage(
        `PDF "${res.fileName}" uploaded & scraped (${res.analytes?.length || 0} parameter(s) extracted via ${res.extractionSource}).`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to upload & extract PDF");
    } finally {
      setIsUploadingPdf(false);
      e.target.value = "";
    }
  };

  const handleSubmitSpecimen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await createClinicalEntry(selectedOrder.encounterId, {
        type: "SPECIMEN_COLLECTION",
        content: {
          orderEntryId: selectedOrder.orderEntryId,
          requestedItem: selectedOrder.requestedItem,
          accessionId: accessionId.trim(),
          specimenType: specimenType.trim(),
          status: specimenMode,
          notes: collectionNotes.trim() || undefined,
          collectedAt: new Date().toISOString(),
        },
      });
      setSuccessMessage(
        specimenMode === "COLLECTED"
          ? `Specimen ${accessionId} accessioned for ${selectedOrder.requestedItem}.`
          : `Specimen marked REJECTED for ${selectedOrder.requestedItem}.`
      );
      setSelectedOrder(null);
      await loadWorklist();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to record specimen collection");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitBenchResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const validRows = analytes.filter((a) => a.parameter.trim() && a.value.trim());
    if (validRows.length === 0) {
      setErrorMessage("Enter at least one parameter and measured value.");
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const hasCritical = validRows.some((a) => a.flag === "CRITICAL");
      await createClinicalEntry(selectedOrder.encounterId, {
        type: "LAB_RESULT",
        content: {
          orderEntryId: selectedOrder.orderEntryId,
          requestedItem: selectedOrder.requestedItem,
          instrumentId: instrumentId.trim() || undefined,
          hasCriticalValue: hasCritical,
          results: validRows,
          notes: benchNotes.trim() || undefined,
          clinicalSummary: uploadedDoc?.clinicalSummary || benchNotes.trim() || undefined,
          extractedImpression: uploadedDoc?.impression || undefined,
          documentId: uploadedDoc?.documentId || selectedOrder.documentId || undefined,
          documentFileName: uploadedDoc?.fileName || selectedOrder.documentFileName || undefined,
          performedAt: new Date().toISOString(),
        },
      });
      setSuccessMessage(
        `Bench results submitted for ${selectedOrder.requestedItem}. Queued for Pathologist verification.`
      );
      setSelectedOrder(null);
      await loadWorklist();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to submit bench results");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyPathology = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (!isPathologist) {
      setErrorMessage("Only a Pathologist can sign and release final diagnostic reports.");
      return;
    }
    if (!impression.trim()) {
      setErrorMessage("Pathologist interpretive impression is required.");
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await createClinicalEntry(selectedOrder.encounterId, {
        type: "PATHOLOGY_REPORT",
        content: {
          orderEntryId: selectedOrder.orderEntryId,
          requestedItem: selectedOrder.requestedItem,
          impression: impression.trim(),
          clinicalCorrelation: clinicalCorrelation.trim() || undefined,
          verifiedAt: new Date().toISOString(),
        },
      });
      setSuccessMessage(
        `Report verified and released to patient chart for ${selectedOrder.requestedItem}.`
      );
      setSelectedOrder(null);
      await loadWorklist();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to verify pathology report");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderPriorityBadge = (priority: string) => {
    const p = (priority || "ROUTINE").toUpperCase();
    if (p === "STAT") {
      return (
        <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-red-50 text-[#DC2626] border border-red-300">
          STAT
        </span>
      );
    }
    if (p === "URGENT") {
      return (
        <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-800 border border-amber-300">
          URGENT
        </span>
      );
    }
    return (
      <span className="font-mono text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] text-slate-600 border border-[#D1D5DB]">
        ROUTINE
      </span>
    );
  };

  return (
    <LabWorkstationShell activeTab={activeTab} onTabChange={setActiveTab} counts={counts}>
      {/* Page Header & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
            {activeTab === "queue" && "DIAGNOSTIC ORDER & SPECIMEN COLLECTION QUEUE"}
            {activeTab === "bench" && "ANALYZER BENCH & RESULT ENTRY WORKLIST"}
            {activeTab === "verify" && "PATHOLOGIST VERIFICATION & SIGN-OFF"}
            {activeTab === "archive" && "VERIFIED DIAGNOSTIC REPORTS ARCHIVE"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeTab === "queue" &&
              "Accession incoming physician requisitions, collect patient specimens, or log sample rejections."}
            {activeTab === "bench" &&
              "Enter quantitative/qualitative test values, reference ranges, and critical flags for collected specimens."}
            {activeTab === "verify" &&
              "Review bench results against clinical indication and electronically attest final diagnostic reports."}
            {activeTab === "archive" &&
              "Chronological archive of pathologist-verified laboratory and diagnostic reports."}
          </p>
        </div>

        <button
          type="button"
          onClick={loadWorklist}
          disabled={isLoading}
          className="px-3 py-1.5 border border-[#D1D5DB] bg-white text-slate-700 rounded-[3px] text-xs font-medium hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw size={13} className={isLoading ? "animate-spin text-slate-500" : "text-slate-500"} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Feedback Banners */}
      {successMessage && (
        <div className="p-3 rounded-[3px] bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button type="button" onClick={() => setSuccessMessage(null)} className="font-bold cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded-[3px] bg-red-50 border border-red-300 text-red-900 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="font-bold cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 text-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by test name, patient ID, or ordering staff ID..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex items-center gap-2">
          <ThemedSelect
            value={kindFilter}
            onChange={setKindFilter}
            options={[
              { value: "ALL", label: "All Categories" },
              { value: "LAB", label: "Laboratory" },
              { value: "IMAGING", label: "Imaging" },
              { value: "PROCEDURE", label: "Procedure" },
            ]}
          />
          <ThemedSelect
            value={priorityFilter}
            onChange={setPriorityFilter}
            options={[
              { value: "ALL", label: "All Priorities" },
              { value: "STAT", label: "STAT Only" },
              { value: "URGENT", label: "Urgent" },
              { value: "ROUTINE", label: "Routine" },
            ]}
          />
        </div>
      </div>

      {/* Worklist Table */}
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D1D5DB] bg-[#F9FAFB] text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <th className="px-3 py-2">Priority</th>
                <th className="px-3 py-2">Patient ID</th>
                <th className="px-3 py-2">Requested Diagnostic / Test</th>
                <th className="px-3 py-2">Ordered By</th>
                <th className="px-3 py-2">Ordered At</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading diagnostic worklist...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No diagnostic orders in this queue.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const specContent = item.specimenEntry?.content as Record<string, unknown> | undefined;
                  const accId = specContent?.accessionId ? String(specContent.accessionId) : null;
                  return (
                    <tr key={item.orderEntryId} className="hover:bg-[#F3F4F6] transition-colors">
                      <td className="px-3 py-2.5 whitespace-nowrap">{renderPriorityBadge(item.priority)}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                        PT-{item.patientId ?? "N/A"}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{item.requestedItem}</div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-mono">{item.orderKind}</span>
                          {accId && <span className="ml-2 font-mono text-[#1D4ED8]">[{accId}]</span>}
                          {item.indication && <span className="ml-2">— {item.indication}</span>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        {item.orderedBy?.staffId || "PHYSICIAN"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {formatDateTime(item.orderedAt)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`font-mono text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-[2px] border ${
                            item.status === "VERIFIED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : item.status === "REJECTED"
                              ? "bg-red-50 text-[#DC2626] border-red-200"
                              : item.status === "RESULT_PENDING_REVIEW"
                              ? "bg-blue-50 text-[#1D4ED8] border-blue-200"
                              : "bg-[#F9FAFB] text-slate-700 border-[#D1D5DB]"
                          }`}
                        >
                          {item.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openOrderAction(item)}
                          className="px-2.5 py-1 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {item.status === "ORDERED" || item.status === "REJECTED"
                            ? "Collect Specimen"
                            : item.status === "COLLECTED"
                            ? "Enter Results"
                            : item.status === "RESULT_PENDING_REVIEW"
                            ? isPathologist
                              ? "Review & Verify"
                              : "View Draft"
                            : "View Report"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action Modal for Specimen / Bench Result / Pathologist Sign-off / Report */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-2xl bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#D1D5DB] bg-[#F9FAFB] px-4 py-3">
              <div className="flex items-center gap-2">
                {selectedOrder.status === "ORDERED" || selectedOrder.status === "REJECTED" ? (
                  <TestTube className="w-4 h-4 text-[#1D4ED8]" />
                ) : selectedOrder.status === "COLLECTED" ? (
                  <FlaskConical className="w-4 h-4 text-[#1D4ED8]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
                )}
                <div>
                  <div className="text-xs font-bold uppercase tracking-tight text-slate-900">
                    {selectedOrder.requestedItem}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    PT-{selectedOrder.patientId ?? "N/A"} | {selectedOrder.priority} | Ordered by{" "}
                    {selectedOrder.orderedBy?.staffId}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. Specimen Collection Form */}
            {(selectedOrder.status === "ORDERED" || selectedOrder.status === "REJECTED") && (
              <form onSubmit={handleSubmitSpecimen} className="p-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                      Collection Outcome
                    </label>
                    <ThemedSelect
                      value={specimenMode}
                      onChange={(v) => setSpecimenMode(v as "COLLECTED" | "REJECTED")}
                      className="w-full"
                      options={[
                        { value: "COLLECTED", label: "Specimen Collected & Accessioned" },
                        { value: "REJECTED", label: "Specimen Rejected (Hemolyzed / Insufficient)" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                      Accession / Barcode ID
                    </label>
                    <input
                      type="text"
                      value={accessionId}
                      onChange={(e) => setAccessionId(e.target.value)}
                      required
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                    Specimen Type / Container
                  </label>
                  <ThemedSelect
                    value={specimenType}
                    onChange={setSpecimenType}
                    className="w-full"
                    options={[
                      { value: "Whole Blood (EDTA)", label: "Whole Blood (EDTA Lavender Top)" },
                      { value: "Serum (SST)", label: "Serum Separator (SST Gold Top)" },
                      { value: "Plasma (Heparin)", label: "Plasma (Lithium Heparin)" },
                      { value: "Urine (Sterile)", label: "Urine (Sterile Container)" },
                      { value: "Swab / Culture", label: "Microbiology Swab / Culture" },
                      { value: "Tissue Biopsy", label: "Tissue Biopsy (Formalin)" },
                      { value: "Radiology Study", label: "Radiology / Imaging Acquisition" },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                    Collection / Rejection Notes
                  </label>
                  <textarea
                    rows={2}
                    value={collectionNotes}
                    onChange={(e) => setCollectionNotes(e.target.value)}
                    placeholder="Site, fasting status, or rejection reason..."
                    className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-3 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-slate-700 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? "Saving..." : "Confirm Specimen Log"}
                  </button>
                </div>
              </form>
            )}

            {/* 2. Bench & Analyzer Result Entry Form */}
            {selectedOrder.status === "COLLECTED" && (
              <form onSubmit={handleSubmitBenchResult} className="p-4 space-y-3 text-xs">
                {/* PDF Soft Copy Upload & AI Extraction Box */}
                <div className="p-3 rounded-[3px] border border-dashed border-[#1D4ED8]/50 bg-blue-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-900 text-xs">
                        Upload Diagnostic Report PDF (AI Auto-Fill)
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {uploadedDoc
                          ? `Attached: ${uploadedDoc.fileName} (${uploadedDoc.extractionSource})`
                          : "Attach a hospital lab/imaging PDF to automatically scrape test values & patient summary."}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {uploadedDoc?.documentId && (
                      <button
                        type="button"
                        onClick={() =>
                          setViewerDoc({ id: uploadedDoc.documentId, name: uploadedDoc.fileName })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>View PDF</span>
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isUploadingPdf ? "Extracting..." : "Upload PDF"}</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={handlePdfUpload}
                        disabled={isUploadingPdf}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                      Analyzer / Bench ID
                    </label>
                    <input
                      type="text"
                      value={instrumentId}
                      onChange={(e) => setInstrumentId(e.target.value)}
                      className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        setAnalytes((prev) => [
                          ...prev,
                          { parameter: "", value: "", unit: "", referenceRange: "", flag: "NORMAL" },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-[#1D4ED8] font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Parameter
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-1">
                  {analytes.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center p-2 rounded-[3px] border border-[#E5E7EB] bg-[#F9FAFB]"
                    >
                      <input
                        type="text"
                        placeholder="Parameter"
                        value={row.parameter}
                        onChange={(e) =>
                          setAnalytes((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, parameter: e.target.value } : r))
                          )
                        }
                        className="col-span-4 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Value"
                        value={row.value}
                        onChange={(e) =>
                          setAnalytes((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                          )
                        }
                        className="col-span-2 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs font-mono"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Unit"
                        value={row.unit}
                        onChange={(e) =>
                          setAnalytes((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r))
                          )
                        }
                        className="col-span-2 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Ref Range"
                        value={row.referenceRange}
                        onChange={(e) =>
                          setAnalytes((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, referenceRange: e.target.value } : r))
                          )
                        }
                        className="col-span-2 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs font-mono"
                      />
                      <div className="col-span-2 flex items-center gap-1">
                        <select
                          value={row.flag}
                          onChange={(e) =>
                            setAnalytes((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, flag: e.target.value as LabAnalyteRow["flag"] } : r
                              )
                            )
                          }
                          className="w-full text-[11px]"
                        >
                          <option value="NORMAL">NORMAL</option>
                          <option value="LOW">LOW</option>
                          <option value="HIGH">HIGH</option>
                          <option value="CRITICAL">CRITICAL</option>
                        </select>
                        {analytes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setAnalytes((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-[#DC2626] p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                    Bench / QC Notes
                  </label>
                  <textarea
                    rows={2}
                    value={benchNotes}
                    onChange={(e) => setBenchNotes(e.target.value)}
                    placeholder="Quality control check, dilution factor, or specimen observations..."
                    className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-3 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-slate-700 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? "Submitting..." : "Submit for Pathologist Review"}
                  </button>
                </div>
              </form>
            )}

            {/* 3. Pathologist Verification or Verified Report View */}
            {(selectedOrder.status === "RESULT_PENDING_REVIEW" || selectedOrder.status === "VERIFIED") && (
              <div className="p-4 space-y-3 text-xs">
                {(() => {
                  const resContent = selectedOrder.resultEntry?.content as Record<string, unknown> | undefined;
                  const docId =
                    selectedOrder.documentId ||
                    (resContent?.documentId ? String(resContent.documentId) : null);
                  const docName =
                    selectedOrder.documentFileName ||
                    (resContent?.documentFileName ? String(resContent.documentFileName) : null);
                  const aiSummary = resContent?.clinicalSummary ? String(resContent.clinicalSummary) : null;

                  return (
                    <>
                      {(docId || aiSummary) && (
                        <div className="p-3 rounded-[3px] border border-[#D1D5DB] bg-[#F9FAFB] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="space-y-0.5">
                            <div className="text-[10px] font-bold uppercase text-[#1D4ED8] font-mono">
                              Extracted Clinical Summary
                            </div>
                            <p className="text-xs text-slate-800">
                              {aiSummary || "Attached diagnostic soft copy ready for review."}
                            </p>
                          </div>
                          {docId && (
                            <button
                              type="button"
                              onClick={() => setViewerDoc({ id: docId, name: docName })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[#1D4ED8] font-semibold shrink-0 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>View / Print PDF</span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Bench Results Summary Table */}
                {Boolean(selectedOrder.resultEntry?.content) && (
                  <div className="border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                    <div className="bg-[#F9FAFB] border-b border-[#D1D5DB] px-3 py-1.5 text-[10px] font-bold uppercase text-slate-700">
                      Measured Bench Results
                    </div>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E7EB] bg-white text-[10px] font-bold uppercase text-slate-500">
                          <th className="px-3 py-1.5">Parameter</th>
                          <th className="px-3 py-1.5">Value</th>
                          <th className="px-3 py-1.5">Unit</th>
                          <th className="px-3 py-1.5">Ref Range</th>
                          <th className="px-3 py-1.5">Flag</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB] text-[11px]">
                        {(
                          ((selectedOrder.resultEntry?.content as Record<string, unknown> | undefined)
                            ?.results as LabAnalyteRow[]) || []
                        ).map((r, i) => (
                          <tr key={i}>
                            <td className="px-3 py-1.5 font-semibold text-slate-900">{r.parameter}</td>
                            <td className="px-3 py-1.5 font-mono text-slate-900">{r.value}</td>
                            <td className="px-3 py-1.5 text-slate-600">{r.unit}</td>
                            <td className="px-3 py-1.5 font-mono text-slate-500">{r.referenceRange}</td>
                            <td className="px-3 py-1.5">
                              <span
                                className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border ${
                                  r.flag === "CRITICAL"
                                    ? "bg-red-50 text-[#DC2626] border-red-300"
                                    : r.flag === "HIGH" || r.flag === "LOW"
                                    ? "bg-amber-50 text-amber-800 border-amber-300"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }`}
                              >
                                {r.flag}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {selectedOrder.status === "RESULT_PENDING_REVIEW" ? (
                  isPathologist ? (
                    <form onSubmit={handleVerifyPathology} className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                          Pathologist Interpretive Impression <span className="text-[#DC2626]">*</span>
                        </label>
                        <textarea
                          rows={3}
                          value={impression}
                          onChange={(e) => setImpression(e.target.value)}
                          required
                          placeholder="Clinical interpretation, diagnostic impression, or microscopic findings..."
                          className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                          Clinical Correlation / Recommendations
                        </label>
                        <input
                          type="text"
                          value={clinicalCorrelation}
                          onChange={(e) => setClinicalCorrelation(e.target.value)}
                          placeholder="Optional follow-up or repeat testing recommendation..."
                          className="w-full bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(null)}
                          className="px-3 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-slate-700 font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="px-4 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {isSubmitting ? "Verifying..." : "Verify & Release Report"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="p-3 rounded-[3px] bg-amber-50 border border-amber-300 text-amber-900 text-xs">
                      Awaiting Pathologist electronic verification before release to the patient chart.
                    </div>
                  )
                ) : (
                  Boolean(selectedOrder.pathologyReportEntry?.content) && (
                    <div className="p-3 rounded-[3px] border border-emerald-300 bg-emerald-50 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-emerald-800">
                        Pathologist Verified Impression (
                        {selectedOrder.pathologyReportEntry?.author?.staffId})
                      </div>
                      <p className="text-xs text-slate-900">
                        {String(
                          (selectedOrder.pathologyReportEntry?.content as Record<string, unknown>)
                            ?.impression || ""
                        )}
                      </p>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <DiagnosticPdfModal
        documentId={viewerDoc?.id || null}
        fileName={viewerDoc?.name}
        onClose={() => setViewerDoc(null)}
      />
    </LabWorkstationShell>
  );
}

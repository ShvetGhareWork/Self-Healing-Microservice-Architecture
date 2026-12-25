"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ehrTokens } from "@/lib/ehrTokens";
import ThemedSelect from "@/components/ui/ThemedSelect";

const ML_DETECTOR_BASE =
  process.env.NEXT_PUBLIC_ML_DETECTOR_URL || "http://localhost:8000";

interface RemediationDiagnosis {
  root_cause?: string;
  risk_level?: "HIGH_RISK" | "LOW_RISK" | string;
  blast_radius?: string;
  target_file?: string | null;
  search_text?: string | null;
  replace_text?: string | null;
  verification_command?: string;
  explanation?: string;
  _llm_source?: string;
}

interface RemediationDraft {
  incident_id: string;
  created_at: string;
  approved_at?: string;
  service_name: string;
  state_category: string;
  reason: string;
  telemetry: Record<string, number>;
  diagnosis: RemediationDiagnosis;
  patch_result?: {
    applied?: boolean;
    branch?: string | null;
    tests_passed?: boolean | null;
    verification_skipped?: string | null;
    error?: string;
  };
  status: string;
  recent_commits?: string;
  logs_excerpt?: string;
}

interface WatcherEvent {
  timestamp: string;
  service_name: string;
  action: string;
  score: number;
  threshold: number;
  cpu_usage: number;
  memory_usage: number;
  latency_ms: number;
  error_rate: number;
  active_db_connections: number;
  in_flight_requests: number;
  reason: string;
}

type ConsoleTab = "drafts" | "events";

export default function AiRemediationConsole() {
  const [activeTab, setActiveTab] = useState<ConsoleTab>("drafts");
  const [drafts, setDrafts] = useState<RemediationDraft[]>([]);
  const [events, setEvents] = useState<WatcherEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [serviceFilter, setServiceFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Manual Incident Test Modal
  const [showAnalyzeModal, setShowAnalyzeModal] = useState(false);
  const [analyzeForm, setAnalyzeForm] = useState({
    service_name: "clinical-service",
    state_category: "STATEFUL_TRANSACTIONAL",
    reason: "Elevated 5xx error rate and p95 latency spike",
    latency_ms: "850",
    error_rate: "0.22",
    logs_override:
      "java.lang.NullPointerException: Cannot invoke getOrderEntryId() at LabDiagnosticsService.java:142",
  });
  const [analyzing, setAnalyzing] = useState(false);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [draftsRes, eventsRes] = await Promise.all([
        fetch(`${ML_DETECTOR_BASE}/remediation/drafts`),
        fetch(`${ML_DETECTOR_BASE}/remediation/events?limit=60`),
      ]);
      if (!draftsRes.ok) {
        throw new Error(`Remediation API returned HTTP ${draftsRes.status}`);
      }
      const draftsData: RemediationDraft[] = await draftsRes.json();
      setDrafts(draftsData);
      if (draftsData.length > 0 && !selectedId) {
        setSelectedId(draftsData[0].incident_id);
      }
      if (eventsRes.ok) {
        setEvents(await eventsRes.json());
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach ml-anomaly-detector at :8000"
      );
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 5000);
    return () => clearInterval(timer);
  }, [loadAll]);

  const filteredDrafts = useMemo(() => {
    return drafts.filter((d) => {
      if (serviceFilter !== "ALL" && d.service_name !== serviceFilter) return false;
      if (statusFilter !== "ALL" && d.status !== statusFilter) return false;
      return true;
    });
  }, [drafts, serviceFilter, statusFilter]);

  const selectedDraft = useMemo(
    () =>
      filteredDrafts.find((d) => d.incident_id === selectedId) ||
      filteredDrafts[0] ||
      null,
    [filteredDrafts, selectedId]
  );

  const stats = useMemo(() => {
    const pending = drafts.filter((d) => d.status === "PENDING_DEVELOPER_SCREENING").length;
    const autoPatched = drafts.filter(
      (d) => d.status === "AUTO_PATCHED_STAGING" || d.status === "APPLIED_BY_AI"
    ).length;
    const approved = drafts.filter(
      (d) => d.status === "APPROVED_BY_DEVELOPER" || d.status === "APPLIED_BY_AI"
    ).length;
    return { total: drafts.length, pending, autoPatched, approved };
  }, [drafts]);

  const handleApprove = async (incidentId: string) => {
    try {
      const res = await fetch(
        `${ML_DETECTOR_BASE}/remediation/drafts/${incidentId}/approve`,
        { method: "POST" }
      );
      if (res.ok) {
        await loadAll();
      }
    } catch {
      setError("Failed to approve remediation draft");
    }
  };

  const handleManualAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzing(true);
    setError(null);
    try {
      const res = await fetch(`${ML_DETECTOR_BASE}/remediation/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_name: analyzeForm.service_name,
          state_category: analyzeForm.state_category,
          reason: analyzeForm.reason,
          telemetry: {
            latency_ms: parseFloat(analyzeForm.latency_ms) || 0,
            error_rate: parseFloat(analyzeForm.error_rate) || 0,
          },
          logs_override: analyzeForm.logs_override,
        }),
      });
      if (!res.ok) throw new Error(`Analyze failed (HTTP ${res.status})`);
      const created: RemediationDraft = await res.json();
      setShowAnalyzeModal(false);
      setSelectedId(created.incident_id);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis request failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const servicesList = useMemo(() => {
    const s = new Set(drafts.map((d) => d.service_name));
    return ["ALL", ...Array.from(s)];
  }, [drafts]);

  return (
    <div
      className="min-h-screen text-slate-900 font-sans antialiased"
      style={{
        backgroundColor: ehrTokens.colors.pageBg,
        fontFamily: ehrTokens.typography.fontSans,
        fontSize: ehrTokens.typography.fontSizeBody,
      }}
    >
      {/* Row 1: Slim Admin Header (Publicly Accessible for Testing) */}
      <header className="bg-white border-b border-[#D1D5DB] px-4 py-2 flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="font-bold text-slate-900 hover:text-blue-700 tracking-tight"
          >
            MEDICORE HOSPITAL INFORMATION SYSTEM
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-normal">
            ADMINISTRATIVE OPERATIONS CONSOLE
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] border border-[#D1D5DB] text-slate-600">
            OPEN TESTING MODE (NO AUTH)
          </span>
          <span className="text-slate-300">|</span>
          <Link href="/dashboard" className="text-[#1D4ED8] hover:underline">
            Admin Home
          </Link>
        </div>
      </header>

      {/* Row 2: Flat Navigation Tabs matching AdminWorkstationShell */}
      <div className="bg-white border-b border-[#D1D5DB] px-4 select-none">
        <div className="flex items-center gap-6 overflow-x-auto max-w-[1700px] mx-auto">
          {[
            { label: "Staff Directory & Personnel", href: "/dashboard", active: false },
            { label: "Patient Admissions & Bed Roster", href: "/admissions", active: false },
            { label: "Audit Logs & System Activity", href: "/activity", active: false },
            { label: "AI Self-Healing & Remediation", href: "/remediation", active: true },
          ].map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`py-2.5 text-[13px] whitespace-nowrap transition-colors relative ${
                tab.active
                  ? "text-[#1D4ED8] font-semibold border-b-2 border-[#1D4ED8] -mb-[1px]"
                  : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="w-full px-4 py-4 max-w-[1700px] mx-auto space-y-3 text-xs">
        {/* Title & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
              AI Self-Healing &amp; Incident Remediation Console
            </h1>
            <p className="text-xs text-slate-500">
              Visualizes detected service errors, Prometheus telemetry anomalies, local LLM root-cause analyses, and proposed code solutions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAnalyzeModal(true)}
              className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-blue-700 text-white rounded-[2px] text-xs font-medium cursor-pointer"
            >
              + Analyze Incident
            </button>
            <button
              type="button"
              onClick={loadAll}
              className="px-3 py-1.5 border border-[#D1D5DB] bg-white hover:bg-slate-50 text-slate-700 rounded-[2px] text-xs font-medium cursor-pointer"
            >
              Refresh (Auto 5s)
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-300 text-red-800 px-3 py-2 rounded-[2px] flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="font-bold bg-transparent border-none cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Total Incidents</div>
            <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">{stats.total}</div>
          </div>
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Pending Developer Review</div>
            <div className="text-lg font-bold font-mono text-amber-700 mt-0.5">{stats.pending}</div>
          </div>
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Auto-Patched (Staging)</div>
            <div className="text-lg font-bold font-mono text-[#1D4ED8] mt-0.5">{stats.autoPatched}</div>
          </div>
          <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Approved Solutions</div>
            <div className="text-lg font-bold font-mono text-emerald-700 mt-0.5">{stats.approved}</div>
          </div>
        </div>

        {/* Sub-Tabs: Errors & AI Solutions vs Live Watcher Feed */}
        <div className="bg-white border border-[#D1D5DB] rounded-[3px]">
          <div className="px-4 border-b border-[#E5E7EB] flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveTab("drafts")}
                className={`py-2.5 text-[13px] cursor-pointer bg-transparent border-x-0 border-t-0 ${
                  activeTab === "drafts"
                    ? "text-[#1D4ED8] font-semibold border-b-2 border-[#1D4ED8] -mb-[1px]"
                    : "text-slate-600 hover:text-slate-900 border-b-2 border-transparent -mb-[1px]"
                }`}
              >
                Errors &amp; AI Solutions ({drafts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("events")}
                className={`py-2.5 text-[13px] cursor-pointer bg-transparent border-x-0 border-t-0 ${
                  activeTab === "events"
                    ? "text-[#1D4ED8] font-semibold border-b-2 border-[#1D4ED8] -mb-[1px]"
                    : "text-slate-600 hover:text-slate-900 border-b-2 border-transparent -mb-[1px]"
                }`}
              >
                Live Watcher Activity ({events.length})
              </button>
            </div>

            {activeTab === "drafts" && (
              <div className="flex items-center gap-2 py-1.5">
                <ThemedSelect
                  value={serviceFilter}
                  onChange={setServiceFilter}
                  options={servicesList.map((s) => ({
                    value: s,
                    label: s === "ALL" ? "All Services" : s,
                  }))}
                  className="w-44"
                />
                <ThemedSelect
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: "ALL", label: "All Statuses" },
                    { value: "PENDING_DEVELOPER_SCREENING", label: "Pending Review" },
                    { value: "AUTO_PATCHED_STAGING", label: "Auto-Patched" },
                    { value: "APPROVED_BY_DEVELOPER", label: "Approved" },
                  ]}
                  className="w-44"
                />
              </div>
            )}
          </div>

          {activeTab === "drafts" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
              {/* Left Master List */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E5E7EB] divide-y divide-[#E5E7EB] max-h-[600px] overflow-y-auto">
                {loading ? (
                  <div className="p-6 text-center text-slate-500">Loading incidents...</div>
                ) : filteredDrafts.length === 0 ? (
                  <div className="p-6 text-center text-slate-500">
                    No remediation incidents recorded yet. Click &ldquo;+ Analyze Incident&rdquo; or run a load test to generate one.
                  </div>
                ) : (
                  filteredDrafts.map((d) => {
                    const isSelected = selectedDraft?.incident_id === d.incident_id;
                    const isHigh = d.diagnosis?.risk_level === "HIGH_RISK";
                    return (
                      <button
                        key={d.incident_id}
                        type="button"
                        onClick={() => setSelectedId(d.incident_id)}
                        className={`w-full text-left p-3 cursor-pointer transition-colors block border-none ${
                          isSelected ? "bg-[#EFF6FF]" : "bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono font-bold text-slate-900">
                            {d.service_name}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border ${
                              isHigh
                                ? "bg-red-50 text-red-800 border-red-300"
                                : "bg-blue-50 text-blue-800 border-blue-300"
                            }`}
                          >
                            {d.diagnosis?.risk_level || "HIGH_RISK"}
                          </span>
                        </div>
                        <div className="text-slate-700 font-medium line-clamp-1">
                          {d.reason}
                        </div>
                        <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-500">
                          <span>{d.status}</span>
                          <span>{new Date(d.created_at).toLocaleTimeString()}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Detail Panel: Side-by-side Problem & AI Solution */}
              <div className="lg:col-span-8 p-4 space-y-4">
                {!selectedDraft ? (
                  <div className="py-12 text-center text-slate-500">
                    Select an incident from the left list to inspect its error details and AI-generated solution.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {selectedDraft.incident_id}
                          </span>
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] border border-[#D1D5DB]">
                            {selectedDraft.state_category}
                          </span>
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] border border-[#D1D5DB]">
                            Model: {selectedDraft.diagnosis?._llm_source || "unknown"}
                          </span>
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          Trigger: <strong>{selectedDraft.reason}</strong> · {new Date(selectedDraft.created_at).toLocaleString()}
                        </div>
                      </div>
                      {selectedDraft.status === "PENDING_DEVELOPER_SCREENING" && (
                        <button
                          type="button"
                          onClick={() => handleApprove(selectedDraft.incident_id)}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-[2px] text-xs font-medium cursor-pointer"
                        >
                          Approve &amp; Apply Fix
                        </button>
                      )}
                    </div>

                    {/* Telemetry Snapshot */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {Object.entries(selectedDraft.telemetry || {}).map(([k, v]) => (
                        <div key={k} className="bg-[#F9FAFB] border border-[#E5E7EB] p-2 rounded-[2px]">
                          <div className="text-[10px] uppercase text-slate-500">{k}</div>
                          <div className="font-mono font-bold text-slate-900">{String(v)}</div>
                        </div>
                      ))}
                    </div>

                    {/* Problem vs Solution */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="border border-[#D1D5DB] rounded-[2px] p-3 space-y-2 bg-[#F9FAFB]">
                        <div className="font-bold text-slate-900 uppercase text-[11px]">
                          Detected Error &amp; Root Cause
                        </div>
                        <p className="text-slate-800 leading-relaxed">
                          {selectedDraft.diagnosis?.root_cause || "No root cause recorded."}
                        </p>
                        <div className="text-[11px] text-slate-600">
                          <strong>Blast Radius:</strong> {selectedDraft.diagnosis?.blast_radius || "N/A"}
                        </div>
                        {selectedDraft.logs_excerpt && (
                          <div>
                            <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">
                              Logs / Stacktrace Excerpt
                            </div>
                            <pre className="bg-white border border-[#E5E7EB] p-2 rounded-[2px] font-mono text-[11px] text-red-800 overflow-x-auto max-h-48 whitespace-pre-wrap">
                              {selectedDraft.logs_excerpt}
                            </pre>
                          </div>
                        )}
                      </div>

                      <div className="border border-[#D1D5DB] rounded-[2px] p-3 space-y-2 bg-white">
                        <div className="font-bold text-slate-900 uppercase text-[11px]">
                          Proposed Solution &amp; Verification
                        </div>
                        <p className="text-slate-700 leading-relaxed">
                          {selectedDraft.diagnosis?.explanation || "Review the target file and verification command below before applying."}
                        </p>
                        <div className="font-mono text-[11px] text-slate-700">
                          <strong>Target File:</strong> {selectedDraft.diagnosis?.target_file || "Manual inspection"}
                        </div>
                        {selectedDraft.diagnosis?.search_text && (
                          <div className="space-y-1">
                            <div className="text-[10px] uppercase font-semibold text-slate-500">
                              Proposed Code Change
                            </div>
                            <pre className="bg-red-50 border border-red-200 p-2 rounded-[2px] font-mono text-[11px] text-red-900 overflow-x-auto whitespace-pre-wrap">
                              - {selectedDraft.diagnosis.search_text}
                            </pre>
                            <pre className="bg-emerald-50 border border-emerald-200 p-2 rounded-[2px] font-mono text-[11px] text-emerald-900 overflow-x-auto whitespace-pre-wrap">
                              + {selectedDraft.diagnosis.replace_text}
                            </pre>
                          </div>
                        )}
                        <div className="font-mono text-[11px] bg-[#F9FAFB] border border-[#E5E7EB] p-2 rounded-[2px]">
                          <strong>Verify:</strong> {selectedDraft.diagnosis?.verification_command || "mvn test"}
                        </div>
                        {selectedDraft.patch_result && (selectedDraft.patch_result.applied || selectedDraft.patch_result.error) && (
                          <div
                            className={`p-2 rounded-[2px] border text-[11px] font-mono ${
                              selectedDraft.patch_result.applied
                                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                                : "bg-amber-50 border-amber-300 text-amber-900"
                            }`}
                          >
                            {selectedDraft.patch_result.applied ? (
                              <>
                                <div>Patch Applied Successfully</div>
                                {selectedDraft.patch_result.branch && (
                                  <div>Branch: {selectedDraft.patch_result.branch}</div>
                                )}
                                {selectedDraft.patch_result.verification_skipped && (
                                  <div>Note: {selectedDraft.patch_result.verification_skipped}</div>
                                )}
                              </>
                            ) : (
                              <div>Patch Not Applied: {selectedDraft.patch_result.error}</div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] uppercase text-slate-600">
                    <th className="py-2 px-3">Time</th>
                    <th className="py-2 px-3">Service</th>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Score / Threshold</th>
                    <th className="py-2 px-3">CPU / Mem / Latency</th>
                    <th className="py-2 px-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {events.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No live watcher events recorded yet. Ensure ml-anomaly-detector is running with ENABLE_TELEMETRY_WATCHER=true.
                      </td>
                    </tr>
                  ) : (
                    events.map((ev, i) => (
                      <tr key={`${ev.timestamp}-${ev.service_name}-${i}`} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-slate-500">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                          {ev.service_name}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border ${
                              ev.action.includes("ESCALATE") || ev.action.includes("AUTO_RECOVER")
                                ? "bg-red-50 text-red-800 border-red-300"
                                : "bg-slate-50 text-slate-700 border-slate-300"
                            }`}
                          >
                            {ev.action}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-800">
                          {ev.score.toFixed(3)} / {ev.threshold.toFixed(3)}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600">
                          {ev.cpu_usage}% · {ev.memory_usage}% · {ev.latency_ms}ms
                        </td>
                        <td className="py-2 px-3 text-slate-700 max-w-md truncate" title={ev.reason}>
                          {ev.reason}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Manual Incident Analysis Modal */}
      {showAnalyzeModal && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleManualAnalyze}
            className="bg-white border border-[#D1D5DB] rounded-[3px] shadow-xl w-full max-w-lg p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <h3 className="font-bold text-slate-900 text-sm">
                Analyze Service Error with Local AI
              </h3>
              <button
                type="button"
                onClick={() => setShowAnalyzeModal(false)}
                className="text-slate-400 hover:text-slate-700 bg-transparent border-none cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Service</label>
                <ThemedSelect
                  className="w-full"
                  value={analyzeForm.service_name}
                  onChange={(val) => setAnalyzeForm({ ...analyzeForm, service_name: val })}
                  options={[
                    "clinical-service",
                    "patient-service",
                    "identity-service",
                    "doctor-service",
                    "appointment-service",
                    "insurance-service",
                    "api-gateway",
                  ]}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">State Category</label>
                <ThemedSelect
                  className="w-full"
                  value={analyzeForm.state_category}
                  onChange={(val) => setAnalyzeForm({ ...analyzeForm, state_category: val })}
                  options={["STATEFUL_TRANSACTIONAL", "STATELESS_AUTO_HEAL"]}
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Incident Reason</label>
              <input
                required
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
                value={analyzeForm.reason}
                onChange={(e) => setAnalyzeForm({ ...analyzeForm, reason: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Latency (ms)</label>
                <input
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono"
                  value={analyzeForm.latency_ms}
                  onChange={(e) => setAnalyzeForm({ ...analyzeForm, latency_ms: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Error Rate (0–1)</label>
                <input
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono"
                  value={analyzeForm.error_rate}
                  onChange={(e) => setAnalyzeForm({ ...analyzeForm, error_rate: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Error / Stacktrace Snippet</label>
              <textarea
                rows={4}
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono text-[11px]"
                value={analyzeForm.logs_override}
                onChange={(e) => setAnalyzeForm({ ...analyzeForm, logs_override: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setShowAnalyzeModal(false)}
                className="px-3 py-1.5 border border-[#D1D5DB] bg-white rounded-[2px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={analyzing}
                className="px-3 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] font-medium cursor-pointer disabled:opacity-50"
              >
                {analyzing ? "Analyzing with Local AI..." : "Analyze Incident"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

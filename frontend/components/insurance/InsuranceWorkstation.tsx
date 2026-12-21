"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearAuthSession, getUserProfile, UserProfile } from "@/lib/auth";
import { ehrTokens } from "@/lib/ehrTokens";
import InactivityLogout from "../clinical/InactivityLogout";
import ClinicalAlertBell from "../clinical/ClinicalAlertBell";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

interface InsuranceClaim {
  id: string;
  patientId: number;
  policyNumber: string;
  provider: string;
  claimType: string;
  claimedAmount: number;
  approvedAmount: number | null;
  settledAmount: number | null;
  status: "SUBMITTED" | "PRE_AUTH_APPROVED" | "VERIFIED" | "SETTLED" | "DENIED" | string;
  clinicalSummary: string | null;
  reviewerStaffId: string | null;
  reviewerNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface InsurancePolicy {
  id: number;
  policyNumber: string;
  provider: string;
  validUntil: string;
  patientId: number | null;
}

type InsuranceTab = "active" | "archive" | "policies";

export default function InsuranceWorkstation() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<InsuranceTab>("active");
  const [claims, setClaims] = useState<InsuranceClaim[]>([]);
  const [policies, setPolicies] = useState<InsurancePolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New Claim Modal
  const [showNewClaim, setShowNewClaim] = useState(false);
  const [claimForm, setClaimForm] = useState({
    patientId: "",
    policyNumber: "",
    provider: "",
    claimType: "PRE_AUTH",
    claimedAmount: "",
    clinicalSummary: "",
  });

  // Decision Modal
  const [selectedClaim, setSelectedClaim] = useState<InsuranceClaim | null>(null);
  const [decisionAction, setDecisionAction] = useState<"pre-auth" | "verify" | "settle" | "deny">("pre-auth");
  const [decisionAmount, setDecisionAmount] = useState("");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // New Policy Modal
  const [showNewPolicy, setShowNewPolicy] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    patientId: "",
    policyNumber: "",
    provider: "",
    validUntil: "",
  });

  useEffect(() => {
    setProfile(getUserProfile());
  }, []);

  const getToken = () =>
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const loadData = useCallback(async () => {
    const token = getToken();
    if (!token) {
      router.push("/clinical/login");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [claimsRes, policiesRes] = await Promise.all([
        fetch(`${API_BASE}/insurance/v1/claims`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE}/insurance/v1/policies`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (!claimsRes.ok) throw new Error(`Failed to fetch claims (HTTP ${claimsRes.status})`);
      setClaims(await claimsRes.json());
      if (policiesRes.ok) {
        setPolicies(await policiesRes.json());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load insurance data");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeClaims = useMemo(
    () => claims.filter((c) => c.status !== "SETTLED" && c.status !== "DENIED"),
    [claims]
  );
  const archivedClaims = useMemo(
    () => claims.filter((c) => c.status === "SETTLED" || c.status === "DENIED"),
    [claims]
  );

  const totals = useMemo(() => {
    return claims.reduce(
      (acc, c) => {
        acc.claimed += Number(c.claimedAmount || 0);
        acc.approved += Number(c.approvedAmount || 0);
        acc.settled += Number(c.settledAmount || 0);
        return acc;
      },
      { claimed: 0, approved: 0, settled: 0 }
    );
  }, [claims]);

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/insurance/v1/claims`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId: Number(claimForm.patientId),
          policyNumber: claimForm.policyNumber,
          provider: claimForm.provider,
          claimType: claimForm.claimType,
          claimedAmount: Number(claimForm.claimedAmount),
          clinicalSummary: claimForm.clinicalSummary,
        }),
      });
      if (!res.ok) throw new Error(`Submit claim failed (HTTP ${res.status})`);
      setShowNewClaim(false);
      setClaimForm({
        patientId: "",
        policyNumber: "",
        provider: "",
        claimType: "PRE_AUTH",
        claimedAmount: "",
        clinicalSummary: "",
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit claim");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDecision = (
    claim: InsuranceClaim,
    action: "pre-auth" | "verify" | "settle" | "deny"
  ) => {
    setSelectedClaim(claim);
    setDecisionAction(action);
    setDecisionAmount(
      String(
        action === "deny"
          ? 0
          : claim.approvedAmount && claim.approvedAmount > 0
          ? claim.approvedAmount
          : claim.claimedAmount
      )
    );
    setDecisionNotes("");
  };

  const handleDecisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClaim) return;
    const token = getToken();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE}/insurance/v1/claims/${selectedClaim.id}/${decisionAction}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: decisionAction === "deny" ? 0 : Number(decisionAmount),
            reviewerStaffId: profile?.staffId || "INS-2026",
            reviewerNotes: decisionNotes.trim() || undefined,
          }),
        }
      );
      if (!res.ok) throw new Error(`Claim action failed (HTTP ${res.status})`);
      setSelectedClaim(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update claim");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/insurance/v1/policies`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId: policyForm.patientId ? Number(policyForm.patientId) : null,
          policyNumber: policyForm.policyNumber,
          provider: policyForm.provider,
          validUntil: policyForm.validUntil,
        }),
      });
      if (!res.ok) throw new Error(`Policy creation failed (HTTP ${res.status})`);
      setShowNewPolicy(false);
      setPolicyForm({ patientId: "", policyNumber: "", provider: "", validUntil: "" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create policy");
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = profile?.fullName || profile?.username || "Insurance Coordinator";
  const staffId = profile?.staffId || "INS-2026";
  const primaryRole = profile?.roles?.[0] || "INSURANCE_COORDINATOR";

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
            href="/insurance"
            className="font-bold text-slate-900 hover:text-[#1D4ED8] tracking-tight"
          >
            MEDICORE EHR
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-normal">
            Insurance &amp; Billing Workstation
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
            { id: "active" as InsuranceTab, label: "Claims & Pre-Auth Queue", count: activeClaims.length },
            { id: "archive" as InsuranceTab, label: "Settled & Denied Archive", count: archivedClaims.length },
            { id: "policies" as InsuranceTab, label: "Patient Policies", count: policies.length },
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
                <span
                  className={`font-mono text-[10px] px-1.5 rounded-[2px] border ${
                    isActive
                      ? "bg-blue-50 text-[#1D4ED8] border-blue-200"
                      : "bg-[#F9FAFB] text-slate-500 border-[#E5E7EB]"
                  }`}
                >
                  {tab.count}
                </span>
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

        {/* Financial KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Pending Queue</div>
            <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">{activeClaims.length}</div>
          </div>
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Total Claimed</div>
            <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">₹{totals.claimed.toFixed(2)}</div>
          </div>
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Total Approved</div>
            <div className="text-lg font-bold font-mono text-[#1D4ED8] mt-0.5">₹{totals.approved.toFixed(2)}</div>
          </div>
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] p-3">
            <div className="text-[11px] uppercase text-slate-500 font-semibold">Total Settled</div>
            <div className="text-lg font-bold font-mono text-emerald-700 mt-0.5">₹{totals.settled.toFixed(2)}</div>
          </div>
        </div>

        {activeTab !== "policies" ? (
          <div className="bg-white border border-[#D1D5DB] rounded-[2px]">
            <div className="px-4 py-3 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  {activeTab === "active"
                    ? "Claims Verification & Pre-Authorization Queue"
                    : "Settled & Denied Claims Archive"}
                </h1>
                <p className="text-xs text-slate-500">
                  Manage pre-authorizations, clinical claim verification, and final payer billing settlements.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewClaim(true)}
                  className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-blue-700 text-white rounded-[2px] text-xs font-medium cursor-pointer"
                >
                  + Submit Claim / Pre-Auth
                </button>
                <button
                  type="button"
                  onClick={loadData}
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
                    <th className="py-2 px-3">Policy &amp; Payer</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Claimed</th>
                    <th className="py-2 px-3">Approved / Settled</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Adjudication Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Loading insurance claims...
                      </td>
                    </tr>
                  ) : (activeTab === "active" ? activeClaims : archivedClaims).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No claims in this queue.
                      </td>
                    </tr>
                  ) : (
                    (activeTab === "active" ? activeClaims : archivedClaims).map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                          PT-{c.patientId}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{c.provider}</div>
                          <div className="font-mono text-[10px] text-slate-500">{c.policyNumber}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                          {c.claimType}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-900">
                          ₹{Number(c.claimedAmount).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          ₹{Number(c.approvedAmount || 0).toFixed(2)} / ₹{Number(c.settledAmount || 0).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border ${
                              c.status === "SETTLED"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : c.status === "DENIED"
                                ? "bg-red-50 text-red-800 border-red-300"
                                : "bg-blue-50 text-blue-800 border-blue-300"
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5">
                          {c.status === "SUBMITTED" && (
                            <button
                              type="button"
                              onClick={() => handleOpenDecision(c, "pre-auth")}
                              className="px-2 py-1 border border-[#D1D5DB] bg-white hover:bg-slate-50 rounded-[2px] text-[11px] cursor-pointer"
                            >
                              Pre-Auth
                            </button>
                          )}
                          {(c.status === "SUBMITTED" || c.status === "PRE_AUTH_APPROVED") && (
                            <button
                              type="button"
                              onClick={() => handleOpenDecision(c, "verify")}
                              className="px-2 py-1 border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-[2px] text-[11px] cursor-pointer"
                            >
                              Verify
                            </button>
                          )}
                          {c.status !== "SETTLED" && c.status !== "DENIED" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenDecision(c, "settle")}
                                className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-[2px] text-[11px] cursor-pointer"
                              >
                                Settle
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenDecision(c, "deny")}
                                className="px-2 py-1 border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 rounded-[2px] text-[11px] cursor-pointer"
                              >
                                Deny
                              </button>
                            </>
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
          <div className="bg-white border border-[#D1D5DB] rounded-[2px]">
            <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase">
                  Registered Patient Insurance Policies
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPolicy(true)}
                className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-blue-700 text-white rounded-[2px] text-xs font-medium cursor-pointer"
              >
                + Register Policy
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] uppercase text-slate-600">
                    <th className="py-2 px-3">Policy Number</th>
                    <th className="py-2 px-3">Provider</th>
                    <th className="py-2 px-3">Patient ID</th>
                    <th className="py-2 px-3">Valid Until</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {policies.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        No insurance policies registered yet.
                      </td>
                    </tr>
                  ) : (
                    policies.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-semibold text-slate-900">{p.policyNumber}</td>
                        <td className="py-2 px-3 text-slate-800">{p.provider}</td>
                        <td className="py-2 px-3 font-mono text-slate-700">
                          {p.patientId != null ? `PT-${p.patientId}` : "Unassigned"}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600">{p.validUntil}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Submit Claim Modal */}
      {showNewClaim && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitClaim}
            className="bg-white border border-[#D1D5DB] rounded-[3px] shadow-xl w-full max-w-md p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <h3 className="font-bold text-slate-900 text-sm">Submit Insurance Claim / Pre-Auth</h3>
              <button
                type="button"
                onClick={() => setShowNewClaim(false)}
                className="text-slate-400 hover:text-slate-700 bg-transparent border-none cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Patient ID *</label>
                <input
                  type="number"
                  required
                  value={claimForm.patientId}
                  onChange={(e) => setClaimForm({ ...claimForm, patientId: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Claim Type *</label>
                <select
                  value={claimForm.claimType}
                  onChange={(e) => setClaimForm({ ...claimForm, claimType: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
                >
                  <option value="PRE_AUTH">PRE_AUTH</option>
                  <option value="INPATIENT_CLAIM">INPATIENT_CLAIM</option>
                  <option value="DIAGNOSTIC_CLAIM">DIAGNOSTIC_CLAIM</option>
                  <option value="PHARMACY_CLAIM">PHARMACY_CLAIM</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Policy Number *</label>
                <input
                  type="text"
                  required
                  value={claimForm.policyNumber}
                  onChange={(e) => setClaimForm({ ...claimForm, policyNumber: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Claimed Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={claimForm.claimedAmount}
                  onChange={(e) => setClaimForm({ ...claimForm, claimedAmount: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Insurance Provider *</label>
              <input
                type="text"
                required
                value={claimForm.provider}
                onChange={(e) => setClaimForm({ ...claimForm, provider: e.target.value })}
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Clinical Summary / Justification</label>
              <textarea
                rows={2}
                value={claimForm.clinicalSummary}
                onChange={(e) => setClaimForm({ ...claimForm, clinicalSummary: e.target.value })}
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button type="button" onClick={() => setShowNewClaim(false)} className="px-3 py-1.5 border border-[#D1D5DB] bg-white rounded-[2px] cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="px-3 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] font-medium cursor-pointer">
                {submitting ? "Submitting..." : "Submit Claim"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Adjudicate Modal */}
      {selectedClaim && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleDecisionSubmit}
            className="bg-white border border-[#D1D5DB] rounded-[3px] shadow-xl w-full max-w-md p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <h3 className="font-bold text-slate-900 text-sm uppercase">
                {decisionAction === "pre-auth"
                  ? "Approve Pre-Authorization"
                  : decisionAction === "verify"
                  ? "Verify Claim"
                  : decisionAction === "settle"
                  ? "Settle Billing Claim"
                  : "Deny Claim"}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedClaim(null)}
                className="text-slate-400 hover:text-slate-700 bg-transparent border-none cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] p-2.5 rounded-[2px]">
              <div className="font-semibold">PT-{selectedClaim.patientId} · {selectedClaim.provider}</div>
              <div className="font-mono text-[11px] text-slate-600">
                {selectedClaim.policyNumber} · Claimed: ₹{Number(selectedClaim.claimedAmount).toFixed(2)}
              </div>
            </div>
            {decisionAction !== "deny" && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {decisionAction === "settle" ? "Settlement Amount (₹)" : "Approved Amount (₹)"}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={decisionAmount}
                  onChange={(e) => setDecisionAmount(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reviewer Notes</label>
              <textarea
                rows={2}
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button type="button" onClick={() => setSelectedClaim(null)} className="px-3 py-1.5 border border-[#D1D5DB] bg-white rounded-[2px] cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="px-3 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] font-medium cursor-pointer">
                {submitting ? "Saving..." : "Confirm"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Register Policy Modal */}
      {showNewPolicy && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePolicy}
            className="bg-white border border-[#D1D5DB] rounded-[3px] shadow-xl w-full max-w-md p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <h3 className="font-bold text-slate-900 text-sm">Register Insurance Policy</h3>
              <button
                type="button"
                onClick={() => setShowNewPolicy(false)}
                className="text-slate-400 hover:text-slate-700 bg-transparent border-none cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Patient ID</label>
                <input
                  type="number"
                  value={policyForm.patientId}
                  onChange={(e) => setPolicyForm({ ...policyForm, patientId: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Valid Until *</label>
                <input
                  type="date"
                  required
                  value={policyForm.validUntil}
                  onChange={(e) => setPolicyForm({ ...policyForm, validUntil: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Policy Number *</label>
              <input
                type="text"
                required
                value={policyForm.policyNumber}
                onChange={(e) => setPolicyForm({ ...policyForm, policyNumber: e.target.value })}
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Provider *</label>
              <input
                type="text"
                required
                value={policyForm.provider}
                onChange={(e) => setPolicyForm({ ...policyForm, provider: e.target.value })}
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button type="button" onClick={() => setShowNewPolicy(false)} className="px-3 py-1.5 border border-[#D1D5DB] bg-white rounded-[2px] cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="px-3 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] font-medium cursor-pointer">
                {submitting ? "Saving..." : "Save Policy"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

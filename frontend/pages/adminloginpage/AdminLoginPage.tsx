"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Lock,
  User,
  Eye,
  EyeOff,
  KeyRound,
  AlertTriangle,
  ChevronLeft
} from "lucide-react";
import Link from "next/link";
import { extractRoles, storeAuthSession } from "@/lib/auth";
import { API_BASE_URL } from "@/lib/api/config";

export default function AdminLoginPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [authMode, setAuthMode] = useState<"password" | "badge">("password");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [badgeToken, setBadgeToken] = useState("");
  const [tempToken, setTempToken] = useState("");
  const [totpCode, setTotpCode] = useState("");

  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!searchParams) return;
    const errorParam = searchParams.get("error");
    if (errorParam) {
      if (errorParam === "unauthorized") {
        setError("Access denied: Your account lacks Hospital Administrator privileges.");
      } else if (errorParam === "session-expired") {
        setError("Administrative session expired. Please authenticate again.");
      } else {
        setError(decodeURIComponent(errorParam));
      }
    }
  }, [searchParams]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: staffId.trim(),
          password: password,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || "Invalid administrative credentials.");
      }

      // Check if MFA is required
      if (result.mfaRequired && result.tempToken) {
        setTempToken(result.tempToken);
        setStep(2);
        setError("");
        return;
      }

      const roles = extractRoles(result.jwt);
      const hasAdminRole = roles.some((r) => r === "ADMIN" || r === "ADMINISTRATIVE");

      if (!hasAdminRole) {
        throw new Error("Access restricted: This account does not possess Administrative privileges.");
      }

      storeAuthSession(result.jwt, result.id, {
        username: result.username || staffId.trim(),
        fullName: result.fullName || staffId.trim(),
        email: result.email || "",
        staffId: result.staffId || (staffId.startsWith("ADM-") ? staffId : ""),
        roles: roles,
      });
      router.push("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Authentication failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/mfa/verify-login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tempToken: tempToken,
          totpCode: totpCode.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || "Invalid 6-digit TOTP verification code.");
      }

      const roles = extractRoles(result.jwt);
      const hasAdminRole = roles.some((r) => r === "ADMIN" || r === "ADMINISTRATIVE");

      if (!hasAdminRole) {
        throw new Error("Access restricted: Administrative privileges not found.");
      }

      storeAuthSession(result.jwt, result.id, {
        username: result.username || staffId.trim(),
        fullName: result.fullName || staffId.trim(),
        email: result.email || "",
        staffId: result.staffId || (staffId.startsWith("ADM-") ? staffId : ""),
        roles: roles,
      });
      router.push("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "2FA verification failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBadgeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/badge-login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          badgeToken: badgeToken.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || "Badge token verification failed.");
      }

      const roles = extractRoles(result.jwt);
      const hasAdminRole = roles.some((r) => r === "ADMIN" || r === "ADMINISTRATIVE");

      if (!hasAdminRole) {
        throw new Error("Access restricted: Badge identity does not have Administrative authority.");
      }

      storeAuthSession(result.jwt, result.id, {
        username: result.username || staffId.trim(),
        fullName: result.fullName || staffId.trim(),
        email: result.email || "",
        staffId: result.staffId || staffId.trim(),
        roles: roles,
      });
      router.push("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Badge verification failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#111827] flex flex-col font-sans select-none">
      {/* Top Header Bar */}
      <header className="h-10 bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between text-[12px] shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#111827] tracking-tight">
            MEDICORE HOSPITAL INFORMATION SYSTEM
          </span>
          <span className="text-[#9CA3AF]">|</span>
          <span className="text-[11px] font-semibold text-[#4B5563] uppercase">
            Administrative Operations Gateway
          </span>
        </div>

        <Link
          href="/clinical/login"
          className="text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft size={13} /> Clinical Station Login
        </Link>
      </header>

      {/* Main Form Center Box */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#D1D5DB] rounded-[3px] p-6 space-y-4 shadow-none">
          {/* Card Header */}
          <div className="border-b border-[#E5E7EB] pb-3">
            <h1 className="text-[16px] font-bold text-[#111827]">
              {step === 1 ? "Administrative Operator Authentication" : "Two-Step Verification (2FA)"}
            </h1>
            <p className="text-[12px] text-[#6B7280] mt-0.5">
              {step === 1
                ? "Restricted console. Attributed actions are immutably logged for audit compliance."
                : "Enter the one-time 6-digit TOTP code from your registered Authenticator device."}
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            <>
              {/* Tab Selector: Password vs Hardware Badge */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[3px] text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("password");
                    setError("");
                  }}
                  className={`py-1 text-center font-medium rounded-[2px] transition-colors cursor-pointer ${
                    authMode === "password"
                      ? "bg-white text-[#111827] font-semibold border border-[#D1D5DB]"
                      : "text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  Password Credentials
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("badge");
                    setError("");
                  }}
                  className={`py-1 text-center font-medium rounded-[2px] transition-colors cursor-pointer ${
                    authMode === "badge"
                      ? "bg-white text-[#111827] font-semibold border border-[#D1D5DB]"
                      : "text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  Hardware Badge Token
                </button>
              </div>

              {authMode === "password" ? (
                <form onSubmit={handlePasswordLogin} className="space-y-3 text-[12px]">
                  <div>
                    <label className="block font-semibold text-[#374151] mb-1">
                      Staff ID or Username
                    </label>
                    <input
                      type="text"
                      required
                      value={staffId}
                      onChange={(e) => setStaffId(e.target.value)}
                      placeholder="e.g. ADM-2026-0001 or admin"
                      className="w-full px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] font-mono text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#374151] mb-1">
                      Administrative Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full px-3 py-1.5 pr-8 bg-white border border-[#D1D5DB] rounded-[3px] font-mono text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium rounded-[3px] transition-colors cursor-pointer disabled:opacity-50 text-[13px]"
                  >
                    {loading ? "Verifying Credentials..." : "Sign In to Administrative Console"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleBadgeLogin} className="space-y-3 text-[12px]">
                  <div>
                    <label className="block font-semibold text-[#374151] mb-1">
                      Hardware Badge Token
                    </label>
                    <input
                      type="text"
                      required
                      value={badgeToken}
                      onChange={(e) => setBadgeToken(e.target.value)}
                      placeholder="Scan RFID badge or paste token"
                      className="w-full px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] font-mono text-[13px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium rounded-[3px] transition-colors cursor-pointer disabled:opacity-50 text-[13px]"
                  >
                    {loading ? "Authenticating Badge..." : "Authorize Badge Entry"}
                  </button>
                </form>
              )}
            </>
          ) : (
            <form onSubmit={handleMfaVerify} className="space-y-3 text-[12px]">
              <div>
                <label className="block font-semibold text-[#374151] mb-1">
                  6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="w-full py-2 px-3 bg-white border border-[#D1D5DB] rounded-[3px] text-center font-mono text-[20px] tracking-[0.3em] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 border border-[#D1D5DB] bg-white text-[#374151] rounded-[3px] text-[12px] font-medium hover:bg-[#F9FAFB] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading || totpCode.length !== 6}
                  className="flex-1 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium rounded-[3px] transition-colors cursor-pointer disabled:opacity-50 text-[13px]"
                >
                  {loading ? "Validating Code..." : "Authenticate"}
                </button>
              </div>
            </form>
          )}

          {/* Legal / HIPAA disclaimer footer */}
          <div className="pt-3 border-t border-[#E5E7EB] text-[11px] text-[#6B7280] text-center leading-normal">
            Hospital System Operator Clearance • Authorized Personnel Only • HIPAA Audited
          </div>
        </div>
      </main>
    </div>
  );
}

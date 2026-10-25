"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  QrCode,
  KeyRound,
  ArrowRight,
  AlertTriangle,
  Server,
  Activity,
  ChevronLeft,
  Smartphone,
  CheckCircle2,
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
    } catch (err: any) {
      console.error("Admin login error:", err);
      setError(err.message || "Failed to establish secure connection to Authentication Server.");
    } finally {
      setLoading(false);
    }
  };

  const handleTotpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/mfa/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tempToken: tempToken || staffId.trim(),
          totpCode: totpCode.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || "Invalid 6-digit Authenticator code.");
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
    } catch (err: any) {
      console.error("MFA verification error:", err);
      setError(err.message || "Authenticator verification failed.");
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
          staffId: staffId.trim(),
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
    } catch (err: any) {
      console.error("Badge login error:", err);
      setError(err.message || "Badge verification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex flex-col justify-between font-sans">
      {/* Slim Top Bar Header */}
      <header className="h-10 bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800 tracking-tight">
            MediCore EHR | Administrative Portal
          </span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-[2px] bg-amber-100 text-amber-800 border border-amber-300 font-semibold">
            Restricted Clearance
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-slate-600 hover:text-slate-900 text-xs font-medium hover:underline inline-flex items-center gap-1"
          >
            <ChevronLeft className="size-3 text-slate-400" /> General Login
          </Link>
          <span className="text-slate-300">|</span>
          <Link
            href="/clinical/login"
            className="text-[#1D4ED8] hover:underline text-xs font-semibold"
          >
            Clinical Terminal
          </Link>
        </div>
      </header>

      {/* Main Authentication Area */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
          {/* Section Header */}
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
              <ShieldCheck className="size-4 text-[#1D4ED8]" />
              {step === 1 ? "Administrative Gateway" : "Two-Step Verification"}
            </div>
            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
              Audit Logging Active
            </span>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mb-4 p-2.5 rounded-[3px] bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertTriangle className="size-4 text-red-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">{error}</div>
            </div>
          )}

          {step === 1 ? (
            <>
              <div className="space-y-1 mb-4">
                <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                  Hospital Admin Authentication
                </h1>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Enter authorized staff identifier and credentials or tap an authenticated NFC badge token.
                </p>
              </div>

              {/* Tab switch: Password vs Badge Token */}
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#F9FAFB] rounded-[2px] border border-[#D1D5DB] mb-4 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("password");
                    setError("");
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 font-semibold rounded-[2px] transition-colors cursor-pointer ${
                    authMode === "password"
                      ? "bg-white text-slate-900 border border-[#D1D5DB]"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <KeyRound className="size-3.5 text-slate-500" /> Password Access
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("badge");
                    setError("");
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 font-semibold rounded-[2px] transition-colors cursor-pointer ${
                    authMode === "badge"
                      ? "bg-white text-slate-900 border border-[#D1D5DB]"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <QrCode className="size-3.5 text-slate-500" /> Hardware Badge
                </button>
              </div>

              {/* Password Auth Form */}
              {authMode === "password" ? (
                <form onSubmit={handlePasswordLogin} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Staff ID / Admin Username
                    </label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={staffId}
                        onChange={(e) => setStaffId(e.target.value)}
                        placeholder="ADM-2026-0001 or admin@hospital.org"
                        className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Administrative Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-8 pr-8 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="size-3.5" />
                        ) : (
                          <Eye className="size-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full mt-2 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-xs py-2 rounded-[3px] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-none"
                  >
                    {loading ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        Verifying Credentials...
                      </span>
                    ) : (
                      <>
                        Sign In to Admin Console <ArrowRight className="size-3.5" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* Badge Token Form */
                <form onSubmit={handleBadgeLogin} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Staff Identifier (Staff ID)
                    </label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={staffId}
                        onChange={(e) => setStaffId(e.target.value)}
                        placeholder="ADM-2026-0001"
                        className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Hardware / NFC Badge Token
                    </label>
                    <div className="relative">
                      <QrCode className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={badgeToken}
                        onChange={(e) => setBadgeToken(e.target.value)}
                        placeholder="Tap badge or input token"
                        className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Compatible with standard hospital NFC terminal scanners.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full mt-2 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-xs py-2 rounded-[3px] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-none"
                  >
                    {loading ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        Validating Hardware Token...
                      </span>
                    ) : (
                      <>
                        Verify Badge & Sign In <ArrowRight className="size-3.5" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          ) : (
            /* Step 2: TOTP Multi-Factor Authentication */
            <form onSubmit={handleTotpVerify} className="space-y-4">
              <div className="p-3 rounded-[3px] bg-[#F9FAFB] border border-[#D1D5DB] flex items-start gap-2.5">
                <Smartphone className="size-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 leading-relaxed">
                  <p className="font-bold text-slate-900 mb-0.5">Authenticator Code Required</p>
                  Open your Authenticator app and enter the 6-digit code for{" "}
                  <span className="font-mono font-semibold text-slate-900">{staffId || "Administrator"}</span>.
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                  <span>6-Digit Security Code</span>
                  <span className="text-[10px] text-slate-500 font-mono">30s Refresh Window</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setTotpCode(val);
                  }}
                  placeholder="000 000"
                  className="w-full py-2 px-3 bg-white border border-[#D1D5DB] rounded-[3px] text-xl text-center font-mono tracking-[0.4em] text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setTotpCode("");
                    setError("");
                  }}
                  className="py-1.5 px-3 rounded-[3px] border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="size-3.5" /> Back
                </button>

                <button
                  type="submit"
                  disabled={loading || totpCode.length < 6}
                  className="bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-xs py-1.5 px-3 rounded-[3px] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-none"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      Verifying...
                    </span>
                  ) : (
                    <>
                      Verify Code <CheckCircle2 className="size-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Provisioning link */}
          <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-slate-500">
            <span>Need an Administrator account?</span>
            <Link
              href="/admin/register"
              className="text-[#1D4ED8] font-semibold hover:underline"
            >
              Provision Credentials
            </Link>
          </div>
        </div>
      </main>

      {/* Slim EHR Footer */}
      <footer className="h-9 bg-white border-t border-[#D1D5DB] px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-2">
          <Server className="size-3 text-slate-400" />
          <span>MediCore Self-Healing Microservices Architecture</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-slate-700 font-mono">
            <Activity className="size-3 text-emerald-600" /> Identity Cluster 8081 Active
          </span>
          <span className="text-slate-300">|</span>
          <span>© 2026 MediCore Hospital Systems</span>
        </div>
      </footer>
    </div>
  );
}

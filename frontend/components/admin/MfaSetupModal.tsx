"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Smartphone,
  Copy,
  Check,
  AlertTriangle,
  X,
  ArrowRight,
} from "lucide-react";
import { API_BASE_URL } from "@/lib/api/config";

interface MfaSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  username?: string;
  onMfaEnabled?: () => void;
}

export default function MfaSetupModal({
  isOpen,
  onClose,
  username,
  onMfaEnabled,
}: MfaSetupModalProps) {
  const [step, setStep] = useState<"initial" | "verify" | "success">("initial");
  const [secretKey, setSecretKey] = useState("");
  const [qrCodeUri, setQrCodeUri] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleStartSetup = async () => {
    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("token") || "";
      const storedUserId = localStorage.getItem("userId");
      const targetUser = username || storedUserId || "admin";

      const res = await fetch(`${API_BASE_URL}/auth/mfa/setup?username=${encodeURIComponent(targetUser)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Failed to initialize MFA setup.");
      }

      setSecretKey(data.secretKey);
      setQrCodeUri(data.qrCodeUri);
      setStep("verify");
    } catch (err: any) {
      console.error("MFA setup start error:", err);
      setError(err.message || "Failed to contact authentication server.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("token") || "";
      const storedUserId = localStorage.getItem("userId");
      const targetUser = username || storedUserId || "admin";

      const res = await fetch(`${API_BASE_URL}/auth/mfa/enable?username=${encodeURIComponent(targetUser)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          secretKey: secretKey,
          totpCode: totpCode.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Invalid 6-digit confirmation code.");
      }

      setStep("success");
      if (onMfaEnabled) {
        onMfaEnabled();
      }
    } catch (err: any) {
      console.error("MFA enable error:", err);
      setError(err.message || "Failed to verify 6-digit confirmation code.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyKey = () => {
    if (secretKey) {
      navigator.clipboard.writeText(secretKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-[3px] border border-[#D1D5DB] bg-white p-6 shadow-none text-slate-900 relative">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1 rounded-[3px] hover:bg-slate-100 transition-colors"
          aria-label="Close modal"
        >
          <X className="size-4" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-[#E5E7EB]">
          <ShieldCheck className="size-5 text-[#1D4ED8] shrink-0" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">Two-Factor Authentication (2FA) Setup</h2>
            <p className="text-[11px] text-slate-500">RFC 6238 TOTP Authenticator Security</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-2.5 rounded-[3px] bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertTriangle className="size-4 text-red-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">{error}</div>
          </div>
        )}

        {step === "initial" && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Protect this administrative workstation account by requiring a 6-digit time-based code from an Authenticator app (e.g. Google Authenticator, Microsoft Authenticator) whenever signing in.
            </p>

            <div className="p-3.5 rounded-[3px] bg-[#F9FAFB] border border-[#D1D5DB] space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Smartphone className="size-4 text-[#1D4ED8]" /> Recommended Hospital Security Baseline
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Guarantees administrative integrity even if workstation credentials are inadvertently disclosed.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartSetup}
                disabled={loading}
                className="px-4 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {loading ? "Generating Secret..." : "Set Up Authenticator"} <ArrowRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === "verify" && (
          <form onSubmit={handleConfirmEnable} className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Enter the Base32 Secret Key below into your mobile Authenticator application:
            </p>

            {/* Secret Key Display */}
            <div className="p-3 rounded-[3px] bg-[#F9FAFB] border border-[#D1D5DB] flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Base32 Secret Key</p>
                <p className="font-mono text-sm font-bold text-slate-900 tracking-widest">{secretKey}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyKey}
                className="px-2.5 py-1 rounded-[3px] border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Enter 6-digit verification code
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000 000"
                className="w-full py-2 px-3 bg-white border border-[#D1D5DB] rounded-[3px] text-center font-mono text-xl tracking-[0.4em] text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setStep("initial")}
                className="px-3.5 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading || totpCode.length < 6}
                className="px-4 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {loading ? "Activating..." : "Confirm & Activate 2FA"}
              </button>
            </div>
          </form>
        )}

        {step === "success" && (
          <div className="space-y-4 text-center py-4">
            <div className="size-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
              <Check className="size-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">Two-Factor Authentication Active</h3>
              <p className="text-xs text-slate-500">
                Administrative session is now bound to two-step TOTP authentication.
              </p>
            </div>
            <div className="pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-blue-800 text-xs font-semibold text-white transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

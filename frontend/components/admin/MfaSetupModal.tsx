"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Copy,
  Check,
  AlertTriangle,
  X,
  ArrowRight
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
      if (onMfaEnabled) onMfaEnabled();
    } catch (err: any) {
      setError(err.message || "Failed to enable two-factor authentication.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyKey = () => {
    if (!secretKey) return;
    navigator.clipboard.writeText(secretKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 font-sans text-[13px] text-[#111827]">
      <div className="w-full max-w-lg rounded-[3px] border border-[#D1D5DB] bg-white p-5 shadow-none relative">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#6B7280] hover:text-[#111827] cursor-pointer"
        >
          <X className="size-4" />
        </button>

        {/* Modal Header */}
        <div className="pb-3 mb-3 border-b border-[#E5E7EB]">
          <h2 className="text-[15px] font-bold text-[#111827]">Two-Factor Authentication (2FA)</h2>
          <p className="text-[11px] text-[#6B7280]">RFC 6238 TOTP Standard Authenticator Security</p>
        </div>

        {error && (
          <div className="mb-3 p-2.5 rounded-[3px] bg-[#FEF2F2] border border-[#FCA5A5] text-[#DC2626] text-[12px] flex items-start gap-2">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <div className="leading-relaxed">{error}</div>
          </div>
        )}

        {step === "initial" && (
          <div className="space-y-3">
            <p className="text-[12px] text-[#374151] leading-relaxed">
              Require a time-based 6-digit verification code from your Authenticator app whenever authenticating to this administrative terminal.
            </p>

            <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] text-[11px] text-[#4B5563]">
              <span className="font-semibold text-[#111827] block mb-0.5">Mandatory for Institutional Privileges</span>
              Complies with hospital administrative access protocols and HIPAA multi-factor authentication mandates.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-[12px] font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartSetup}
                disabled={loading}
                className="px-4 py-1.5 rounded-[3px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {loading ? "Initializing..." : "Set Up Authenticator"}
                <ArrowRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === "verify" && (
          <form onSubmit={handleConfirmEnable} className="space-y-3">
            <p className="text-[12px] text-[#374151]">
              Enter the base32 secret key below into your authenticator app (Google Authenticator, Authy, Microsoft Authenticator):
            </p>

            <div className="p-3 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] flex items-center justify-between gap-2">
              <div>
                <span className="block text-[10px] uppercase font-bold text-[#6B7280]">Secret Key</span>
                <span className="font-mono text-[13px] font-bold text-[#111827] tracking-wider select-all">{secretKey}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyKey}
                className="px-2.5 py-1 bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] text-[11px] font-medium rounded-[3px] flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="size-3 text-[#059669]" /> : <Copy className="size-3 text-[#6B7280]" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#374151] mb-1">
                Enter 6-digit confirmation code
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="w-full py-2 px-3 bg-white border border-[#D1D5DB] rounded-[3px] text-center font-mono text-[18px] tracking-[0.3em] text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setStep("initial")}
                className="px-4 py-1.5 rounded-[3px] border border-[#D1D5DB] bg-white text-[12px] font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading || totpCode.length !== 6}
                className="px-4 py-1.5 rounded-[3px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Verifying..." : "Confirm & Enable 2FA"}
              </button>
            </div>
          </form>
        )}

        {step === "success" && (
          <div className="space-y-3 py-2 text-center">
            <div className="text-[#059669] font-bold text-[14px]">
              Two-Factor Authentication Active
            </div>
            <p className="text-[12px] text-[#4B5563]">
              Your administrative credentials now require TOTP code verification on each sign-in.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-1.5 rounded-[3px] bg-[#111827] text-white text-[12px] font-medium cursor-pointer"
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

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  User,
  Mail,
  Key,
  Eye,
  EyeOff,
  AlertTriangle,
  ChevronLeft,
  CheckCircle2
} from "lucide-react";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api/config";

export default function AdminRegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [successData, setSuccessData] = useState<{
    staffId: string;
    username: string;
    email: string;
    fullName: string;
  } | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/admin/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          username: username.trim(),
          password: password,
          secretKey: secretKey.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || "Failed to register administrator.");
      }

      setSuccessData({
        staffId: result.staffId || "ADM-2026-NEW",
        username: result.username || username,
        email: result.email || email,
        fullName: result.fullName || fullName,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Registration failed.";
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
            Administrator Provisioning Gateway
          </span>
        </div>

        <Link
          href="/admin/login"
          className="text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft size={13} /> Return to Sign In
        </Link>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-white border border-[#D1D5DB] rounded-[3px] p-6 space-y-4 shadow-none">
          {successData ? (
            /* Success Provisioning Box */
            <div className="space-y-4">
              <div className="border-b border-[#E5E7EB] pb-3 text-center">
                <CheckCircle2 size={32} className="mx-auto text-[#059669] mb-2" />
                <h1 className="text-[16px] font-bold text-[#111827]">
                  Administrative Account Provisioned
                </h1>
                <p className="text-[12px] text-[#6B7280]">
                  Your administrator credentials have been created in the hospital identity directory.
                </p>
              </div>

              <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] space-y-2 text-[12px]">
                <div className="flex justify-between items-center py-1 border-b border-[#E5E7EB]">
                  <span className="text-[#6B7280]">Assigned Staff ID</span>
                  <span className="font-mono font-bold text-[#111827]">{successData.staffId}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-[#E5E7EB]">
                  <span className="text-[#6B7280]">Full Name</span>
                  <span className="font-medium text-[#111827]">{successData.fullName}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-[#E5E7EB]">
                  <span className="text-[#6B7280]">Username</span>
                  <span className="font-mono text-[#111827]">{successData.username}</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-[#6B7280]">Security Role</span>
                  <span className="font-mono font-semibold text-[#059669]">[ROLE_ADMIN, ROLE_ADMINISTRATIVE]</span>
                </div>
              </div>

              <button
                onClick={() => router.push("/admin/login")}
                className="w-full py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium rounded-[3px] transition-colors cursor-pointer text-[13px]"
              >
                Proceed to Administrative Login
              </button>
            </div>
          ) : (
            /* Registration Form */
            <>
              <div className="border-b border-[#E5E7EB] pb-3">
                <h1 className="text-[16px] font-bold text-[#111827]">
                  Provision Administrator Credentials
                </h1>
                <p className="text-[12px] text-[#6B7280] mt-0.5">
                  Requires Master Institutional Secret Key to establish unrestricted administrative access.
                </p>
              </div>

              {error && (
                <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-start gap-2">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleRegister} className="space-y-3 text-[12px]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#374151] mb-1">
                      Full Legal Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Dr. Eleanor Vance"
                      className="w-full px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#374151] mb-1">
                      Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.vance@medicore.org"
                      className="w-full px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] font-mono text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#374151] mb-1">
                      Admin Username
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="eleanor.vance"
                      className="w-full px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] font-mono text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#374151] mb-1">
                      Password (min 8 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full px-3 py-1.5 pr-8 bg-white border border-[#D1D5DB] rounded-[3px] font-mono text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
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
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-[#374151]">
                      Master Admin Secret Key
                    </label>
                    <span className="font-mono text-[11px] text-[#6B7280]">
                      Default: MediCore@AdminSecret2026
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type={showSecretKey ? "text" : "password"}
                      required
                      value={secretKey}
                      onChange={(e) => setSecretKey(e.target.value)}
                      placeholder="Enter server master secret key"
                      className="w-full px-3 py-1.5 pr-8 bg-white border border-[#D1D5DB] rounded-[3px] font-mono text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecretKey(!showSecretKey)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                    >
                      {showSecretKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium rounded-[3px] transition-colors cursor-pointer disabled:opacity-50 text-[13px] mt-2"
                >
                  {loading ? "Validating & Registering..." : "Provision Administrative Account"}
                </button>
              </form>

              <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#6B7280]">
                <span>Requires server master secret authorization</span>
                <Link href="/admin/login" className="text-[#2563EB] hover:underline font-medium">
                  Already registered? Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

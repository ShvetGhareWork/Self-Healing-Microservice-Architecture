"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Lock,
  User,
  Mail,
  Key,
  Eye,
  EyeOff,
  ArrowRight,
  AlertTriangle,
  Server,
  Activity,
  ChevronLeft,
  BadgeCheck,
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
        throw new Error(
          result.error || result.message || "Failed to register administrator account."
        );
      }

      setSuccessData({
        staffId: result.staffId || "ADM-2026-0001",
        username: result.username || username,
        email: result.email || email,
        fullName: result.fullName || fullName,
      });
    } catch (err: any) {
      console.error("Admin registration error:", err);
      setError(err.message || "Failed to establish connection to Gateway Authentication.");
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
            MediCore EHR | Administrator Provisioning Gateway
          </span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-[2px] bg-amber-100 text-amber-800 border border-amber-300 font-semibold">
            Security Authorization Required
          </span>
        </div>

        <Link
          href="/admin/login"
          className="text-slate-600 hover:text-slate-900 text-xs font-medium hover:underline inline-flex items-center gap-1"
        >
          <ChevronLeft className="size-3 text-slate-400" /> Back to Admin Login
        </Link>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-lg">
          {successData ? (
            /* Success Confirmation Screen */
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
              <div className="size-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-3 mx-auto">
                <BadgeCheck size={22} />
              </div>

              <div className="text-center space-y-1 mb-5">
                <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                  Admin Credentials Provisioned
                </h1>
                <p className="text-xs text-slate-500">
                  Your administrator identity has been registered and assigned clearance.
                </p>
              </div>

              <div className="bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] p-3.5 space-y-2 mb-5 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-[#E5E7EB]">
                  <span className="text-slate-500 font-medium">Assigned Staff ID</span>
                  <span className="font-mono font-bold text-slate-900">
                    {successData.staffId}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-[#E5E7EB]">
                  <span className="text-slate-500 font-medium">Administrator Name</span>
                  <span className="font-semibold text-slate-800">{successData.fullName}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-[#E5E7EB]">
                  <span className="text-slate-500 font-medium">Admin Username</span>
                  <span className="font-mono font-semibold text-slate-800">{successData.username}</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-slate-500 font-medium">Clearance Tier</span>
                  <span className="font-semibold text-emerald-700">ROLE_ADMIN, ROLE_ADMINISTRATIVE</span>
                </div>
              </div>

              <button
                onClick={() => router.push("/admin/login")}
                className="w-full bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-xs py-2 rounded-[3px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-none"
              >
                Proceed to Admin Login <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            /* Registration Form */
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E7EB]">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                  <ShieldCheck className="size-4 text-[#1D4ED8]" />
                  Admin Provisioning Gateway
                </div>
                <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
                  Secured Protocol
                </span>
              </div>

              {error && (
                <div className="mb-4 p-2.5 rounded-[3px] bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertTriangle className="size-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="leading-relaxed font-medium">{error}</div>
                </div>
              )}

              <div className="space-y-0.5 mb-4">
                <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                  Register Administrator Identity
                </h1>
                <p className="text-xs text-slate-500">
                  Provide verified administrator details and the Master Hospital Secret Key.
                </p>
              </div>

              <form onSubmit={handleRegister} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Full Legal Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Dr. Eleanor Vance"
                        className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Admin Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="e.vance@medicore.org"
                        className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Admin Username
                    </label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="eleanor.vance"
                        className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Password (min 8 chars)
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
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
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                      Master Admin Secret Key
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Default: MediCore@AdminSecret2026
                    </span>
                  </div>
                  <div className="relative">
                    <Key className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                    <input
                      type={showSecretKey ? "text" : "password"}
                      required
                      value={secretKey}
                      onChange={(e) => setSecretKey(e.target.value)}
                      placeholder="Enter the server environment secret key"
                      className="w-full pl-8 pr-8 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecretKey(!showSecretKey)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    >
                      {showSecretKey ? <EyeOff size={14} /> : <Eye size={14} />}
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
                      Validating Clearance & Registering...
                    </span>
                  ) : (
                    <>
                      Register Administrator Identity <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-slate-500">
                <span>Already have an administrator account?</span>
                <Link
                  href="/admin/login"
                  className="text-[#1D4ED8] font-semibold hover:underline"
                >
                  Sign in
                </Link>
              </div>
            </div>
          )}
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

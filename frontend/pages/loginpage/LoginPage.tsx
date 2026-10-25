"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  ShieldCheck,
  Lock,
  User,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";

import { extractRoles, getRedirectPathForRoles, storeAuthSession } from "@/lib/auth";
import { API_BASE_URL } from "@/lib/api/config";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!searchParams) return;
    const errorParam = searchParams.get("error");
    if (errorParam) {
      setError(decodeURIComponent(errorParam));
    }
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: (data.username || data.email || "").toString().trim(),
          password: data.password,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || result.message || "Invalid credentials or login failed.");
      }

      storeAuthSession(result.jwt, result.id);
      const roles = extractRoles(result.jwt);
      const targetPath = getRedirectPathForRoles(roles);

      router.push(targetPath);
    } catch (err: any) {
      console.error("Login error:", err);
      setError(err.message || "Failed to connect to the backend server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex flex-col justify-between font-sans">
      {/* Slim Top Header Bar */}
      <header className="h-10 bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800 tracking-tight">
            MediCore EHR | Hospital Information System
          </span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-700 border border-[#D1D5DB]">
            Station Gateway
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/clinical/login"
            className="text-[#1D4ED8] hover:underline text-xs font-semibold"
          >
            Clinical Terminal
          </Link>
          <span className="text-slate-300">|</span>
          <Link
            href="/admin/login"
            className="text-slate-600 hover:text-slate-900 text-xs font-medium hover:underline"
          >
            Admin Console
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
          {/* Card Header Strip */}
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
              <ShieldCheck className="size-4 text-[#1D4ED8]" />
              Hospital Staff & Patient Authentication
            </div>
            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
              HIPAA Compliant
            </span>
          </div>

          <div className="space-y-1 mb-4">
            <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
              Hospital Access Portal
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Sign in with your registered email, username, or staff identifier to access EHR records.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            {error && (
              <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-[3px] border border-red-200 flex items-start gap-2">
                <AlertTriangle className="size-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Email / Staff Identifier / Username
              </label>
              <div className="relative">
                <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                <input
                  type="text"
                  name="username"
                  placeholder="admin@medicore.org, DOC-2026-0001, or patient"
                  className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                  Password
                </label>
                <a
                  href="mailto:support@medicore.org?subject=MediCore%20Password%20Reset%20Request"
                  className="text-[10px] text-[#1D4ED8] hover:underline"
                >
                  Forgot Password?
                </a>
              </div>
              <div className="relative">
                <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="••••••••••••"
                  className="w-full pl-8 pr-8 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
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
                  Authenticating...
                </span>
              ) : (
                <>
                  Sign In Directly <ArrowRight className="size-3.5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-4 pt-3 border-t border-[#E5E7EB] space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>Patient self-registration:</span>
              <Link
                href="/register"
                className="font-semibold text-[#1D4ED8] hover:underline"
              >
                Create Patient Account
              </Link>
            </div>
            <div className="flex items-center justify-between text-slate-500 text-[11px]">
              <span>Clinical Point-of-Care:</span>
              <Link
                href="/clinical/login"
                className="font-medium text-slate-800 hover:underline"
              >
                Scan Clinician Badge &rarr;
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Slim Bottom Footer */}
      <footer className="h-9 bg-white border-t border-[#D1D5DB] px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div>MediCore EHR Workstation · HIPAA Security Rule Verified</div>
        <div>© {new Date().getFullYear()} MediCore Healthcare Information Systems</div>
      </footer>
    </div>
  );
}
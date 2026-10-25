"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  User,
  Mail,
  Phone,
  Lock,
  AlertTriangle,
  ChevronLeft,
} from "lucide-react";

import { API_BASE_URL } from "@/lib/api/config";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleGoogleLogin = () => {
    window.location.href = `${API_BASE_URL}/oauth2/authorization/google`;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: data.email,
          password: data.password,
          name: data.fullName,
          roles: ["PATIENT"],
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Registration failed. Please try again."
        );
      }

      alert("Registration successful. Redirecting to login page...");
      router.push("/login");
    } catch (err: any) {
      console.error("Signup error:", err);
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
            MediCore EHR | Patient Self-Registration Portal
          </span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-700 border border-[#D1D5DB]">
            Public Gateway
          </span>
        </div>

        <Link
          href="/login"
          className="text-slate-600 hover:text-slate-900 text-xs font-medium hover:underline inline-flex items-center gap-1"
        >
          <ChevronLeft className="size-3 text-slate-400" /> Back to Sign In
        </Link>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
          {/* Card Header Strip */}
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
              <ShieldCheck className="size-4 text-[#1D4ED8]" />
              Patient Registration
            </div>
            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
              HIPAA Protected
            </span>
          </div>

          <div className="space-y-1 mb-4">
            <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
              Create Patient Account
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Register your patient identity to review inpatient care plans and prescribed medications.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-[3px] border border-red-200 flex items-start gap-2">
                <AlertTriangle className="size-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Full Name */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Full Legal Name
              </label>
              <div className="relative">
                <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                <input
                  type="text"
                  name="fullName"
                  placeholder="e.g. John Doe"
                  className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                  required
                />
              </div>
            </div>

            {/* Contact Number */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Contact Number
              </label>
              <div className="relative">
                <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                <input
                  type="tel"
                  name="contactNumber"
                  placeholder="+1 (555) 000-0000"
                  className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                <input
                  type="email"
                  name="email"
                  placeholder="patient@example.com"
                  className="w-full pl-8 pr-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Password (min 8 chars)
              </label>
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
                  {showPassword ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Terms Checkbox */}
            <div className="flex items-start gap-2 pt-1">
              <input
                type="checkbox"
                id="terms"
                name="terms"
                className="mt-0.5 rounded-[2px] border-[#D1D5DB] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                required
              />
              <label htmlFor="terms" className="text-[11px] text-slate-600 leading-snug">
                I agree to the{" "}
                <span className="font-semibold text-slate-800">Hospital Inpatient Terms of Care</span> and{" "}
                <span className="font-semibold text-slate-800">HIPAA Privacy Disclosures</span>.
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-xs py-2 rounded-[3px] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-none"
            >
              {loading ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  Registering Account...
                </span>
              ) : (
                <>
                  Create Patient Account <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {/* Social Sign Up */}
          <div className="mt-4 pt-3 border-t border-[#E5E7EB]">
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider text-center mb-2">
              Or authenticate via identity provider
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 border border-[#D1D5DB] rounded-[3px] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Google</span>
              </button>
              <button
                type="button"
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 border border-[#D1D5DB] rounded-[3px] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                </svg>
                <span>GitHub</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E5E7EB] text-center text-xs text-slate-500">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#1D4ED8] hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </main>

      {/* Slim Bottom Footer */}
      <footer className="h-9 bg-white border-t border-[#D1D5DB] px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div>MediCore EHR Workstation · Public Portal</div>
        <div>© {new Date().getFullYear()} MediCore Healthcare Information Systems</div>
      </footer>
    </div>
  );
}
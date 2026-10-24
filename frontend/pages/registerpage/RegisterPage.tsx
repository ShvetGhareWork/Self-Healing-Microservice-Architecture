"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    Eye,
    ArrowRight,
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

            alert("Registration successful! Redirecting to login page...");
            router.push("/login");
        } catch (err: any) {
            console.error("Signup error:", err);
            setError(err.message || "Failed to connect to the backend server.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-screen w-full overflow-hidden flex flex-col lg:flex-row font-sans text-slate-900 bg-white">
            {/* Left Panel - Branding & Information */}
            <div className="w-full lg:w-[45%] h-[10vh] lg:h-full bg-[#f8fafc] p-4 lg:p-12 flex flex-row lg:flex-col justify-between items-center lg:items-start border-b lg:border-b-0 lg:border-r border-slate-200">
                <Link href="/" className="flex items-center gap-2 hover:opacity-85 transition-opacity cursor-pointer" aria-label="Return to Homepage">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#0f172a] text-white">
                        <span className="text-sm font-bold">M</span>
                    </div>
                    <span className="text-lg lg:text-xl font-bold tracking-tight text-[#0f172a]">
                        MediCore
                    </span>
                </Link>

                {/* Hidden on mobile to save vertical space */}
                <div className="hidden lg:block space-y-6 w-full max-w-md">
                    <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-[#0f172a]">
                        Modern Healthcare Infrastructure
                    </h1>
                    <p className="text-slate-500 text-sm leading-relaxed">
                        Connecting patients, doctors, departments, and hospital operations
                        through one secure platform.
                    </p>

                    <div className="space-y-3 pt-2">
                        <div className="flex items-start gap-3">
                            <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[#0f766e] shrink-0 mt-2"></span>
                            <span className="text-sm text-slate-600">
                                Role-based access control and encrypted storage keep patient data secure.
                            </span>
                        </div>
                        <div className="flex items-start gap-3">
                            <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[#0f766e] shrink-0 mt-2"></span>
                            <span className="text-sm text-slate-600">
                                Records sync instantly across all wards and care teams.
                            </span>
                        </div>
                    </div>
                </div>

                <div className="hidden lg:block text-[11px] text-slate-400 font-medium">
                    © {new Date().getFullYear()} MediCore Systems Inc.
                </div>
            </div>

            {/* Right Panel - Registration Form */}
            <div className="flex-1 w-full lg:w-[55%] flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-white">
                <div className="w-full max-w-md border border-slate-200 rounded-xl p-5 sm:p-6 shadow-sm">
                    <div className="space-y-1 mb-5">
                        <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                            Create your MediCore account
                        </h2>
                        <p className="text-slate-500 text-xs sm:text-sm">
                            Get started with a secure hospital management platform.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-3.5">
                        {error && (
                            <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
                                {error}
                            </div>
                        )}

                        {/* Full Name */}
                        <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                                Full Name
                            </label>
                            <input
                                type="text"
                                name="fullName"
                                placeholder="Your full name"
                                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all placeholder:text-slate-400"
                                required
                            />
                        </div>

                        {/* Contact Number */}
                        <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                                Contact Number
                            </label>
                            <input
                                type="tel"
                                name="contactNumber"
                                placeholder="Your phone number"
                                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all placeholder:text-slate-400"
                                required
                            />
                        </div>

                        {/* Email */}
                        <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                                Email Address
                            </label>
                            <input
                                type="email"
                                name="email"
                                placeholder="your@email.com"
                                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all placeholder:text-slate-400"
                                required
                            />
                        </div>

                        {/* Password */}
                        <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    placeholder="Create a strong password"
                                    className="w-full pl-3 pr-9 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all placeholder:text-slate-400"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    <Eye className="w-4 h-4"/>
                                </button>
                            </div>
                            <p className="text-[10px] text-slate-400 pt-0.5">Minimum 8 characters, one uppercase, one number.</p>
                        </div>

                        {/* Terms Checkbox */}
                        <div className="flex items-start gap-2 pt-1">
                            <input
                                type="checkbox"
                                id="terms"
                                name="terms"
                                className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                                required
                            />
                            <label
                                htmlFor="terms"
                                className="text-[11px] sm:text-xs text-slate-600 leading-snug"
                            >
                                I agree to the{" "}
                                <Link href="/" className="font-semibold text-slate-900 hover:underline">
                                    Terms of Service
                                </Link>{" "}
                                and{" "}
                                <Link href="/" className="font-semibold text-slate-900 hover:underline">
                                    Privacy Policy
                                </Link>
                                .
                            </label>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-black hover:bg-slate-800 text-white text-sm font-semibold py-2.5 rounded-lg flex items-center justify-center gap-2 transition-all mt-2 disabled:opacity-50 cursor-pointer"
                        >
                            {loading ? "Creating Account..." : "Create Account"}{" "}
                            <ArrowRight className="w-4 h-4"/>
                        </button>
                    </form>

                    {/* Social Sign Up */}
                    <div className="mt-5">
                        <div className="relative flex items-center py-2">
                            <div className="flex-grow border-t border-slate-200"></div>
                            <span className="flex-shrink-0 mx-4 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Or sign up with
              </span>
                            <div className="flex-grow border-t border-slate-200"></div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 mt-2">
                            <button
                                type="button"
                                onClick={handleGoogleLogin}
                                className="flex items-center justify-center gap-2 px-3 py-2 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                                    <path
                                        fill="currentColor"
                                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                        className="text-[#4285F4]"
                                    />
                                    <path
                                        fill="currentColor"
                                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                        className="text-[#34A853]"
                                    />
                                    <path
                                        fill="currentColor"
                                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                        className="text-[#FBBC05]"
                                    />
                                    <path
                                        fill="currentColor"
                                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                        className="text-[#EA4335]"
                                    />
                                </svg>
                                <span className="text-xs font-semibold text-slate-700">
                  Google
                </span>
                            </button>
                            <button
                                type="button"
                                className="flex items-center justify-center gap-2 px-3 py-2 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                                </svg>
                                <span className="text-xs font-semibold text-slate-700">GitHub</span>
                            </button>
                        </div>
                    </div>

                    <p className="text-center text-xs text-slate-600 mt-5">
                        Already have an account?{" "}
                        <a href="/login" className="font-bold text-slate-900 hover:underline">
                            Sign in
                        </a>
                    </p>
                </div>
            </div>
        </div>
    );
}
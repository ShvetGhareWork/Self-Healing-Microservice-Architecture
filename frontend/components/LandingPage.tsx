"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Lenis from "lenis";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    Bell,
    Building2,
    ChevronRight,
    Cpu,
    Menu,
    Search,
    ShieldCheck,
    X,
    PhoneCall,
    Mail,
    Activity,
    ArrowRight,
} from "lucide-react";

/* =========================================================
   DATA
========================================================= */

const features = [
    {
        code: "MOD-01",
        title: "Patient Management",
        desc: "End-to-end patient lifecycle from admission to discharge with unified MRN tracking.",
    },
    {
        code: "MOD-02",
        title: "Appointments & Roster",
        desc: "Smart scheduling with clinician availability, triage queues, and booking controls.",
    },
    {
        code: "MOD-03",
        title: "Electronic Medical Records",
        desc: "Structured clinical notes, e-prescriptions, vitals charting, and diagnostic results.",
    },
    {
        code: "MOD-04",
        title: "Pharmacy & Laboratory",
        desc: "Integrated medication dispensation, eMAR administration, and lab order workflows.",
    },
    {
        code: "MOD-05",
        title: "Billing & Insurance",
        desc: "Automated claims verification, pre-authorization codes, and payment processing.",
    },
    {
        code: "MOD-06",
        title: "Hospital Analytics",
        desc: "Real-time bed occupancy, department throughput, and operational telemetry.",
    },
];

const securityFeatures = [
    {
        tag: "RBAC",
        title: "Role-Based Access Control",
        desc: "Granular permissions ensure doctors, nurses, and administrators only access authorized charts.",
    },
    {
        tag: "MFA / SSO",
        title: "Secure Authentication",
        desc: "Multi-factor authentication, QR badge verification, and OAuth2 SSO for clinical teams.",
    },
    {
        tag: "AES-256",
        title: "Encrypted Data",
        desc: "TLS 1.3 in-transit and AES-256 at-rest encryption protect sensitive healthcare records.",
    },
    {
        tag: "AUDIT",
        title: "Tamper-Evident Audit Logs",
        desc: "Complete chronological visibility into user activity, orders, and PHI data access.",
    },
];

const navigation = [
    ["Features", "#features"],
    ["Solutions", "#features"],
    ["Security", "#security"],
    ["Architecture", "#architecture"],
    ["Contact", "#contact"],
];

/* =========================================================
   SMOOTH SCROLL (Lenis)
========================================================= */

function useLenis() {
    useEffect(() => {
        const prefersReduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;
        if (prefersReduced) return;

        const lenis = new Lenis({
            duration: 1.0,
            easing: (t: number) => 1 - Math.pow(1 - t, 3),
            smoothWheel: true,
        });

        let rafId: number;
        function raf(time: number) {
            lenis.raf(time);
            rafId = requestAnimationFrame(raf);
        }
        rafId = requestAnimationFrame(raf);

        return () => {
            cancelAnimationFrame(rafId);
            lenis.destroy();
        };
    }, []);
}

/* =========================================================
   COMPONENT
========================================================= */

export default function MediCoreLanding() {
    const [mobileMenu, setMobileMenu] = useState(false);
    const [activeLegalModal, setActiveLegalModal] = useState<"privacy" | "terms" | "security" | null>(null);
    const reduce = useReducedMotion();
    useLenis();

    return (
        <main className="min-h-screen overflow-x-clip bg-[#F3F4F6] font-sans text-[#111827] antialiased selection:bg-blue-100 selection:text-blue-900">
            {/* =====================================================
                TOP WORKSTATION-STYLE HEADER BAR
            ===================================================== */}
            <header className="sticky top-0 z-[100] bg-white border-b border-[#D1D5DB]">
                <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-2.5 sm:px-6 lg:px-8">
                    {/* Brand & System Identifier */}
                    <div className="flex items-center gap-2.5">
                        <Link
                            href="/"
                            className="flex items-center gap-2 text-slate-900 hover:text-[#1D4ED8] transition-colors"
                            aria-label="MediCore Home"
                        >
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] bg-[#1D4ED8] text-white">
                                <span className="text-xs font-bold">M</span>
                            </div>
                            <span className="text-xs sm:text-[13px] font-bold tracking-tight uppercase text-slate-900">
                                MEDICORE EHR
                            </span>
                        </Link>
                        <span className="hidden sm:inline text-slate-300">|</span>
                        <span className="hidden sm:inline text-xs text-slate-500 font-normal">
                            Hospital Information System
                        </span>
                        <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] text-slate-700 border border-[#D1D5DB]">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            System Online
                        </span>
                    </div>

                    {/* Desktop Navigation & Actions */}
                    <div className="hidden items-center gap-5 lg:flex">
                        <nav className="flex items-center gap-4 text-xs">
                            {navigation.map(([label, href]) => (
                                <a
                                    key={label}
                                    href={href}
                                    className="font-medium text-slate-600 transition-colors hover:text-[#1D4ED8]"
                                >
                                    {label}
                                </a>
                            ))}
                        </nav>

                        <span className="text-slate-300 text-xs">|</span>

                        <div className="flex items-center gap-3 text-xs">
                            <Link
                                href="/login"
                                className="font-semibold text-[#1D4ED8] hover:underline"
                            >
                                Sign in
                            </Link>
                            <Link
                                href="/register"
                                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                            >
                                Get Started
                            </Link>
                        </div>
                    </div>

                    {/* Mobile Menu Button */}
                    <button
                        type="button"
                        aria-label="Open menu"
                        aria-expanded={mobileMenu}
                        onClick={() => setMobileMenu((value) => !value)}
                        className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-[#D1D5DB] bg-white text-slate-700 transition hover:bg-slate-50 lg:hidden"
                    >
                        {mobileMenu ? (
                            <X className="h-4 w-4" />
                        ) : (
                            <Menu className="h-4 w-4" />
                        )}
                    </button>
                </div>

                {/* Row 2: Flat Sub-Navigation Bar (Internal Workstation Pattern) */}
                <div className="hidden lg:block border-t border-[#E5E7EB] bg-[#F9FAFB]">
                    <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8 py-1.5 text-[11px]">
                        <div className="flex items-center gap-4 text-slate-500">
                            <span className="font-mono uppercase text-slate-700 font-semibold">
                                PORTAL GATEWAY
                            </span>
                            <span className="text-slate-300">|</span>
                            <Link href="/clinical/login" className="text-[#1D4ED8] hover:underline font-medium">
                                Clinical Terminal
                            </Link>
                            <span className="text-slate-300">|</span>
                            <Link href="/admin/login" className="text-[#1D4ED8] hover:underline font-medium">
                                Admin Console
                            </Link>
                            <span className="text-slate-300">|</span>
                            <Link href="/portal" className="text-[#1D4ED8] hover:underline font-medium">
                                Patient Portal
                            </Link>
                        </div>
                        <div className="flex items-center gap-3 font-mono text-slate-500">
                            <span>TLS 1.3 ENCRYPTED</span>
                            <span className="text-slate-300">|</span>
                            <span className="text-emerald-700 font-semibold">HIPAA COMPLIANT</span>
                        </div>
                    </div>
                </div>

                {/* Mobile Menu */}
                <AnimatePresence initial={false}>
                    {mobileMenu && (
                        <motion.div
                            key="mobile-menu"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: "easeInOut" }}
                            className="overflow-hidden border-t border-[#D1D5DB] bg-white lg:hidden"
                        >
                            <nav className="mx-auto flex max-w-[1440px] flex-col px-4 py-3 sm:px-6">
                                {navigation.map(([label, href]) => (
                                    <a
                                        key={label}
                                        href={href}
                                        onClick={() => setMobileMenu(false)}
                                        className="flex items-center justify-between border-b border-[#E5E7EB] py-2.5 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] transition-colors"
                                    >
                                        {label}
                                        <ChevronRight className="h-4 w-4 text-slate-400" />
                                    </a>
                                ))}

                                {/* Quick Workspace Portals */}
                                <div className="mt-3 pt-2 space-y-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        Workspaces & Portals
                                    </span>
                                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                                        <Link
                                            href="/clinical/dashboard"
                                            onClick={() => setMobileMenu(false)}
                                            className="p-2 rounded-[3px] bg-blue-50 border border-blue-200 text-[#1D4ED8] text-center hover:bg-blue-100 transition-colors"
                                        >
                                            Clinical Station
                                        </Link>
                                        <Link
                                            href="/portal"
                                            onClick={() => setMobileMenu(false)}
                                            className="p-2 rounded-[3px] bg-[#F9FAFB] border border-[#D1D5DB] text-slate-800 text-center hover:bg-slate-100 transition-colors"
                                        >
                                            Patient Portal
                                        </Link>
                                    </div>
                                </div>

                                <div className="mt-3 flex flex-col gap-2">
                                    <Link
                                        href="/login"
                                        onClick={() => setMobileMenu(false)}
                                        className="w-full flex items-center justify-center rounded-[3px] border border-[#D1D5DB] bg-white py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                                    >
                                        Sign in to Account
                                    </Link>
                                    <Link
                                        href="/register"
                                        onClick={() => setMobileMenu(false)}
                                        className="w-full flex items-center justify-center rounded-[3px] bg-[#1D4ED8] py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors"
                                    >
                                        Get Started
                                    </Link>
                                </div>

                                {/* Clickable Contact in Mobile Menu */}
                                <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-slate-500">
                                    <a href="tel:+917249832504" className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8]">
                                        <PhoneCall className="w-3.5 h-3.5 text-[#1D4ED8]" />
                                        <span>+91 724-983-2504</span>
                                    </a>
                                    <a href="mailto:support@medicore.org" className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8]">
                                        <Mail className="w-3.5 h-3.5 text-[#1D4ED8]" />
                                        <span>support@medicore.org</span>
                                    </a>
                                </div>
                            </nav>
                        </motion.div>
                    )}
                </AnimatePresence>
            </header>

            {/* =====================================================
                HERO SECTION (Internal EHR Surface & Crisp Panels)
            ===================================================== */}
            <section className="bg-[#F3F4F6] border-b border-[#D1D5DB]">
                <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
                    <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
                        {/* Hero Copy */}
                        <motion.div
                            initial={{ opacity: 0, y: reduce ? 0 : 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                            className="lg:col-span-5"
                        >
                            <div className="inline-flex items-center gap-2 rounded-[2px] border border-[#D1D5DB] bg-white px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-700 mb-4">
                                <Activity className="h-3 w-3 text-[#1D4ED8]" />
                                <span>Clinical &amp; Administrative Platform</span>
                            </div>

                            <h1 className="text-balance text-[clamp(2rem,4.5vw,3.25rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#111827]">
                                Simplifying Healthcare.
                                <br />
                                <span className="text-[#1D4ED8]">
                                    Connecting Every Department.
                                </span>
                            </h1>

                            <p className="mt-4 max-w-[520px] text-[13px] sm:text-[14px] leading-relaxed text-[#4B5563]">
                                One secure and scalable hospital information system for patients,
                                clinicians, inpatient operations, and bedside care.
                            </p>

                            {/* Action Buttons */}
                            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                                <Link
                                    href="/register"
                                    className="inline-flex items-center justify-center gap-2 rounded-[3px] bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                                >
                                    <span>Get Started</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>

                                <a
                                    href="#features"
                                    className="inline-flex items-center justify-center rounded-[3px] border border-[#D1D5DB] bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                                >
                                    Explore Platform
                                </a>
                            </div>

                            {/* Trust Indicators */}
                            <div className="mt-6 pt-5 border-t border-[#D1D5DB] flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-mono text-slate-600">
                                {["SECURE BY DESIGN", "SCALABLE INFRASTRUCTURE", "UNIFIED EHR"].map((item, index) => (
                                    <React.Fragment key={item}>
                                        {index > 0 && (
                                            <span className="hidden h-3 w-px bg-[#D1D5DB] sm:block" />
                                        )}
                                        <span className="flex items-center gap-1.5">
                                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                                            {item}
                                        </span>
                                    </React.Fragment>
                                ))}
                            </div>
                        </motion.div>

                        {/* Internal Console Preview Card */}
                        <motion.div
                            initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                            className="lg:col-span-7"
                        >
                            <div className="overflow-hidden rounded-[3px] border border-[#D1D5DB] bg-white">
                                {/* Workstation Top Bar */}
                                <div className="flex items-center justify-between border-b border-[#D1D5DB] bg-[#F9FAFB] px-4 py-2.5">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] bg-[#1D4ED8] text-white">
                                            <Building2 className="h-3.5 w-3.5" />
                                        </div>
                                        <div className="flex items-center gap-2 text-xs">
                                            <span className="font-bold text-slate-900">
                                                General Hospital
                                            </span>
                                            <span className="text-slate-300">|</span>
                                            <span className="hidden sm:inline text-slate-500">
                                                Hospital Operations Console
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3 text-slate-500">
                                        <span className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            LIVE SYNC
                                        </span>
                                        <Search className="h-3.5 w-3.5" />
                                        <Bell className="h-3.5 w-3.5" />
                                    </div>
                                </div>

                                {/* Metrics Strip */}
                                <div className="grid grid-cols-2 divide-x divide-y sm:divide-y-0 sm:grid-cols-4 border-b border-[#D1D5DB] divide-[#E5E7EB]">
                                    {[
                                        ["TOTAL PATIENTS", "1,248", "+5.2%"],
                                        ["APPOINTMENTS", "142", "12 Today"],
                                        ["AVAILABLE BEDS", "36", "of 250"],
                                        ["REVENUE", "$42k", "+1.8%"],
                                    ].map(([title, value, sub]) => (
                                        <div key={title} className="bg-white p-3.5">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                                {title}
                                            </p>
                                            <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 font-mono">
                                                {value}
                                            </p>
                                            <p className="mt-0.5 text-[11px] font-medium text-[#1D4ED8]">
                                                {sub}
                                            </p>
                                        </div>
                                    ))}
                                </div>

                                {/* Workstation Body */}
                                <div className="grid gap-3 p-3.5 sm:grid-cols-[1.55fr_1fr] bg-[#F3F4F6]">
                                    {/* Today's Schedule Table */}
                                    <div className="overflow-hidden rounded-[3px] border border-[#D1D5DB] bg-white">
                                        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3.5 py-2.5">
                                            <p className="text-xs font-bold uppercase tracking-tight text-slate-900">
                                                Today&apos;s Schedule
                                            </p>
                                            <span className="text-[11px] font-medium text-[#1D4ED8]">
                                                View all
                                            </span>
                                        </div>

                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                                        <th className="px-3 py-2">Time</th>
                                                        <th className="px-3 py-2">Patient</th>
                                                        <th className="px-3 py-2">Doctor</th>
                                                        <th className="px-3 py-2">Dept</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#E5E7EB] text-[11px] text-slate-700">
                                                    {[
                                                        ["09:00 AM", "Sarah Jenkins", "Dr. Smith", "Cardiology"],
                                                        ["09:30 AM", "Michael Chen", "Dr. Lee", "Neurology"],
                                                        ["10:00 AM", "Emily Davis", "Dr. Smith", "Cardiology"],
                                                    ].map(([time, patient, doctor, department]) => (
                                                        <tr key={time} className="hover:bg-[#F3F4F6] transition-colors">
                                                            <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">{time}</td>
                                                            <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">{patient}</td>
                                                            <td className="px-3 py-2 whitespace-nowrap">{doctor}</td>
                                                            <td className="px-3 py-2 whitespace-nowrap">{department}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Recent Patients Roster */}
                                    <div className="rounded-[3px] border border-[#D1D5DB] bg-white">
                                        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3.5 py-2.5">
                                            <p className="text-xs font-bold uppercase tracking-tight text-slate-900">
                                                Recent Patients
                                            </p>
                                            <span className="text-[10px] font-mono text-slate-500">MRN</span>
                                        </div>

                                        <div className="divide-y divide-[#E5E7EB]">
                                            {[
                                                ["SJ", "Sarah Jenkins", "P-98234"],
                                                ["MC", "Michael Chen", "P-98235"],
                                                ["ED", "Emily Davis", "P-98236"],
                                            ].map(([initials, name, id]) => (
                                                <div key={id} className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F3F4F6] transition-colors">
                                                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border border-[#D1D5DB] bg-[#F9FAFB] text-[10px] font-bold text-slate-700">
                                                        {initials}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-[11px] font-semibold text-slate-900">
                                                            {name}
                                                        </p>
                                                        <p className="font-mono text-[10px] text-slate-500">
                                                            ID: {id}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* =====================================================
                SYSTEM METRICS BAR
            ===================================================== */}
            <section className="border-b border-[#D1D5DB] bg-white">
                <div className="mx-auto grid max-w-[1440px] grid-cols-2 divide-x divide-y divide-[#E5E7EB] sm:grid-cols-4 sm:divide-y-0">
                    {[
                        ["99.99%", "Platform Uptime"],
                        ["RBAC + MFA", "Zero-Trust Access"],
                        ["Microservices", "Self-Healing Mesh"],
                        ["Multi-Hospital", "Centralized Registry"],
                    ].map(([value, label]) => (
                        <div
                            key={label}
                            className="flex flex-col items-center justify-center text-center px-3 py-4"
                        >
                            <p className="font-mono text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900">
                                {value}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                                {label}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* =====================================================
                FEATURES / CLINICAL MODULES
            ===================================================== */}
            <section id="features" className="scroll-mt-24 py-12 sm:py-16">
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#D1D5DB]">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] font-mono">
                                PLATFORM MODULES
                            </span>
                            <h2 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 uppercase">
                                Everything Your Hospital Needs
                            </h2>
                        </div>
                        <p className="max-w-md text-xs text-slate-600 leading-relaxed">
                            Comprehensive clinical and administrative modules designed for every department, unified in one consistent workstation.
                        </p>
                    </div>

                    <div className="mt-5 grid overflow-hidden rounded-[3px] border border-[#D1D5DB] bg-[#E5E7EB] gap-px sm:grid-cols-2 lg:grid-cols-3">
                        {features.map((feature) => (
                            <article
                                key={feature.title}
                                className="bg-white p-5 transition-colors hover:bg-[#F9FAFB]"
                            >
                                <div className="flex items-center justify-between mb-2.5">
                                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] bg-[#F9FAFB] border border-[#D1D5DB] text-slate-600">
                                        {feature.code}
                                    </span>
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                                </div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    {feature.title}
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                    {feature.desc}
                                </p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* =====================================================
                SECURITY & COMPLIANCE
            ===================================================== */}
            <section id="security" className="scroll-mt-24 pb-12 sm:pb-16">
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-4 lg:grid-cols-12">
                        {/* Security Summary Panel */}
                        <div className="rounded-[3px] border border-[#D1D5DB] bg-white lg:col-span-5 flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
                                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                                        <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
                                        <span>Security &amp; Compliance</span>
                                    </div>
                                    <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
                                        HIPAA Ready
                                    </span>
                                </div>

                                <div className="p-5 sm:p-6">
                                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 uppercase">
                                        Built for Healthcare Security
                                    </h2>
                                    <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                                        Enterprise-grade security is built into every layer of MediCore, from cryptographic identity verification to microservice isolation and PHI protection.
                                    </p>
                                </div>
                            </div>

                            <div className="border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3 flex items-center justify-between text-[11px] font-mono text-slate-600">
                                <span>ZERO-TRUST GATEWAY</span>
                                <button
                                    type="button"
                                    onClick={() => setActiveLegalModal("security")}
                                    className="text-[#1D4ED8] hover:underline font-sans font-semibold cursor-pointer"
                                >
                                    View Compliance Specs →
                                </button>
                            </div>
                        </div>

                        {/* Security Feature Cards */}
                        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                            {securityFeatures.map((feature) => (
                                <article
                                    key={feature.title}
                                    className="rounded-[3px] border border-[#D1D5DB] bg-white p-5 flex flex-col justify-between"
                                >
                                    <div>
                                        <span className="inline-block font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] bg-blue-50 text-[#1D4ED8] border border-blue-200 mb-2.5">
                                            {feature.tag}
                                        </span>
                                        <h3 className="text-sm font-bold text-slate-900">
                                            {feature.title}
                                        </h3>
                                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                            {feature.desc}
                                        </p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* =====================================================
                ARCHITECTURE
            ===================================================== */}
            <section id="architecture" className="scroll-mt-24 border-y border-[#D1D5DB] bg-white py-12 sm:py-16">
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                    <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
                        {/* Architecture Copy */}
                        <div className="lg:col-span-4">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] font-mono">
                                SYSTEM ARCHITECTURE
                            </span>
                            <h2 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 uppercase">
                                One Platform. Every Workflow.
                            </h2>
                            <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                                Built on a resilient, self-healing microservices architecture that keeps clinical departments, pharmacies, and billing systems synchronized in real time.
                            </p>

                            <div className="mt-5 space-y-2.5 border-t border-[#E5E7EB] pt-4">
                                {[
                                    "Centralized Clinical Data Hub",
                                    "Self-Healing Microservices Mesh",
                                    "Interoperable API & Event Gateway",
                                ].map((item) => (
                                    <div key={item} className="flex items-center gap-2">
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                                        <span className="text-xs font-medium text-slate-700">
                                            {item}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Architecture Topology Panel */}
                        <div className="lg:col-span-8">
                            <div className="overflow-hidden rounded-[3px] border border-[#D1D5DB] bg-[#F3F4F6]">
                                <div className="flex items-center justify-between border-b border-[#D1D5DB] bg-[#F9FAFB] px-4 py-2 text-[10px] font-mono uppercase text-slate-600">
                                    <span>SERVICE TOPOLOGY // EVENT BUS &amp; API GATEWAY</span>
                                    <span className="text-emerald-700 font-semibold">HEALTHY</span>
                                </div>

                                <div className="p-5 sm:p-7">
                                    <div className="grid items-center gap-4 md:grid-cols-[1fr_180px_1fr]">
                                        {/* Left Nodes */}
                                        <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                                            {[
                                                ["Patients", "PORTAL & RECORDS"],
                                                ["Doctors & Nurses", "CLINICAL TERMINAL"],
                                            ].map(([label, sub]) => (
                                                <div
                                                    key={label}
                                                    className="flex flex-col items-center justify-center rounded-[3px] border border-[#D1D5DB] bg-white px-4 py-4 text-center"
                                                >
                                                    <span className="text-xs font-bold text-slate-900">
                                                        {label}
                                                    </span>
                                                    <span className="mt-0.5 font-mono text-[10px] text-slate-500">
                                                        {sub}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Core Hub */}
                                        <div className="order-first flex flex-col items-center md:order-none">
                                            <div className="flex h-16 w-16 items-center justify-center rounded-[3px] border border-[#1E40AF] bg-[#1D4ED8] text-white">
                                                <Cpu className="h-7 w-7" />
                                            </div>
                                            <p className="mt-2.5 text-xs font-bold uppercase tracking-tight text-slate-900">
                                                MediCore Core
                                            </p>
                                            <p className="mt-0.5 text-center font-mono text-[10px] text-slate-500">
                                                API GATEWAY &amp; OUTBOX
                                            </p>
                                        </div>

                                        {/* Right Nodes */}
                                        <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                                            {[
                                                ["Departments", "LABS & PHARMACY"],
                                                ["Administration", "ROSTER & AUDIT"],
                                            ].map(([label, sub]) => (
                                                <div
                                                    key={label}
                                                    className="flex flex-col items-center justify-center rounded-[3px] border border-[#D1D5DB] bg-white px-4 py-4 text-center"
                                                >
                                                    <span className="text-xs font-bold text-slate-900">
                                                        {label}
                                                    </span>
                                                    <span className="mt-0.5 font-mono text-[10px] text-slate-500">
                                                        {sub}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* =====================================================
                CONTACT & PORTAL ACCESS
            ===================================================== */}
            <section id="contact" className="scroll-mt-24 py-12 sm:py-16">
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                    <div className="rounded-[3px] border border-[#D1D5DB] bg-white p-6 sm:p-10">
                        <div className="mx-auto max-w-2xl text-center">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] font-mono">
                                MEDICORE INPATIENT &amp; HOSPITAL NETWORK
                            </span>
                            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 uppercase">
                                Build a Better Hospital Experience
                            </h2>
                            <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                                Bring your hospital&apos;s operations together on one unified clinical platform. Reduce administrative friction and focus on patient care.
                            </p>
                        </div>

                        {/* Direct Contact Cards */}
                        <div className="mt-8 mx-auto max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                            <a
                                href="tel:+917249832504"
                                className="flex items-center gap-3 p-3.5 rounded-[3px] bg-[#F9FAFB] border border-[#D1D5DB] hover:border-[#1D4ED8] hover:bg-white transition-colors group"
                            >
                                <div className="w-9 h-9 rounded-[3px] bg-blue-50 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shrink-0">
                                    <PhoneCall className="w-4 h-4" />
                                </div>
                                <div>
                                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        Direct Hotline
                                    </span>
                                    <span className="text-xs font-bold font-mono text-slate-900 group-hover:text-[#1D4ED8] transition-colors">
                                        +91 724-983-2504
                                    </span>
                                </div>
                            </a>

                            <a
                                href="mailto:support@medicore.org"
                                className="flex items-center gap-3 p-3.5 rounded-[3px] bg-[#F9FAFB] border border-[#D1D5DB] hover:border-[#1D4ED8] hover:bg-white transition-colors group"
                            >
                                <div className="w-9 h-9 rounded-[3px] bg-blue-50 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shrink-0">
                                    <Mail className="w-4 h-4" />
                                </div>
                                <div>
                                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        Clinical Support
                                    </span>
                                    <span className="text-xs font-bold font-mono text-slate-900 group-hover:text-[#1D4ED8] transition-colors">
                                        support@medicore.org
                                    </span>
                                </div>
                            </a>
                        </div>

                        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                            <Link
                                href="/register"
                                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                            >
                                <span>Get Started</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>

                            <Link
                                href="/clinical/dashboard"
                                className="inline-flex items-center gap-1.5 rounded-[3px] bg-white border border-[#D1D5DB] px-5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                            >
                                Doctor &amp; Nurse Terminal
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* =====================================================
                FOOTER
            ===================================================== */}
            <footer className="border-t border-[#D1D5DB] bg-white">
                <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-5 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8 text-xs">
                    <div className="flex items-center gap-2.5">
                        <Link href="/" className="font-bold tracking-tight uppercase text-slate-900 hover:text-[#1D4ED8] transition-colors">
                            MEDICORE EHR
                        </Link>
                        <span className="text-slate-300">|</span>
                        <p className="text-[11px] text-slate-500">
                            © {new Date().getFullYear()} MediCore Systems Inc. All rights reserved.
                        </p>
                    </div>

                    {/* Footer Contact Quick-links */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-500">
                        <a
                            href="tel:+917249832504"
                            className="inline-flex items-center gap-1 hover:text-[#1D4ED8] transition-colors"
                        >
                            <PhoneCall className="w-3 h-3 text-[#1D4ED8]" />
                            <span className="font-mono">+91 724-983-2504</span>
                        </a>

                        <a
                            href="mailto:support@medicore.org"
                            className="inline-flex items-center gap-1 hover:text-[#1D4ED8] transition-colors"
                        >
                            <Mail className="w-3 h-3 text-[#1D4ED8]" />
                            <span className="font-mono">support@medicore.org</span>
                        </a>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-medium text-slate-600">
                        <button
                            type="button"
                            onClick={() => setActiveLegalModal("privacy")}
                            className="hover:text-[#1D4ED8] transition-colors cursor-pointer"
                        >
                            Privacy Policy
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveLegalModal("terms")}
                            className="hover:text-[#1D4ED8] transition-colors cursor-pointer"
                        >
                            Terms of Service
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveLegalModal("security")}
                            className="hover:text-[#1D4ED8] transition-colors cursor-pointer"
                        >
                            Security &amp; HIPAA
                        </button>

                        <span className="text-slate-300">|</span>

                        <Link href="/admin/login" className="font-semibold text-[#1D4ED8] hover:underline">
                            Admin Portal
                        </Link>

                        <Link href="/portal" className="font-semibold text-[#1D4ED8] hover:underline">
                            Patient Portal
                        </Link>
                    </div>
                </div>
            </footer>

            {/* =====================================================
                LEGAL / COMPLIANCE MODAL (Internal Workstation Style)
            ===================================================== */}
            <AnimatePresence>
                {activeLegalModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto"
                        onClick={() => setActiveLegalModal(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.98, y: 8 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.98, y: 8 }}
                            className="relative w-full max-w-xl rounded-[3px] border border-[#D1D5DB] bg-white text-left overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between border-b border-[#D1D5DB] bg-[#F9FAFB] px-5 py-3">
                                <div>
                                    <span className="text-[10px] font-bold font-mono uppercase tracking-wider text-[#1D4ED8]">
                                        MEDICORE HEALTHCARE LEGAL
                                    </span>
                                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                                        {activeLegalModal === "privacy" && "Privacy Policy & Patient Confidentiality"}
                                        {activeLegalModal === "terms" && "Terms of Clinical Service"}
                                        {activeLegalModal === "security" && "Security, Encryption & HIPAA Compliance"}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setActiveLegalModal(null)}
                                    className="p-1 rounded-[2px] text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors"
                                    aria-label="Close modal"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="p-5 space-y-3 text-xs text-slate-600 leading-relaxed max-h-[60vh] overflow-y-auto">
                                {activeLegalModal === "privacy" && (
                                    <>
                                        <p>
                                            MediCore is committed to protecting patient confidential health information (PHI) in strict compliance with healthcare regulatory frameworks. All clinical records, diagnoses, and medication prescriptions are strictly bound by medical confidentiality standards.
                                        </p>
                                        <p>
                                            We employ role-based access control (RBAC) ensuring only authorized clinicians, attending physicians, and licensed nurses can review your active bedside and encounter charts.
                                        </p>
                                    </>
                                )}
                                {activeLegalModal === "terms" && (
                                    <>
                                        <p>
                                            By accessing the MediCore platform, hospital personnel and patients agree to abide by authorized clinical operational protocols. Electronic signatures recorded for medication orders, notes, and eMAR administration constitute binding medical actions.
                                        </p>
                                        <p>
                                            All system activity, logins, and order dispensations are permanently logged to tamper-evident audit registries.
                                        </p>
                                    </>
                                )}
                                {activeLegalModal === "security" && (
                                    <>
                                        <p>
                                            All patient and clinical communications within the MediCore ecosystem are protected using TLS 1.3 in-transit and AES-256 at-rest encryption.
                                        </p>
                                        <p>
                                            Multi-factor authentication (MFA), QR badge verification, and outbox event streaming guarantee audit readiness across all distributed hospital microservices.
                                        </p>
                                    </>
                                )}
                            </div>

                            <div className="border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setActiveLegalModal(null)}
                                    className="px-4 py-1.5 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold text-xs transition-colors"
                                >
                                    Understood &amp; Close
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </main>
    );
}

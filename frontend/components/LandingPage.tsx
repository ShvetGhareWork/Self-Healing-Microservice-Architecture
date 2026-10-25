"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Lenis from "lenis";
import {
    AnimatePresence,
    motion,
    useReducedMotion,
    type Variants,
} from "framer-motion";
import {
    Bell,
    Building2,
    ChevronRight,
    Cpu,
    Menu,
    Search,
    Shield,
    X,
    PhoneCall,
    Mail,
} from "lucide-react";

/* =========================================================
   FONTS
========================================================= */

const manrope = { variable: "font-sans" };
const inter = { variable: "font-sans" };

/* =========================================================
   DATA
========================================================= */

const features = [
    {
        title: "Patient Management",
        desc: "End-to-end patient lifecycle from admission to discharge.",
    },
    {
        title: "Appointments",
        desc: "Smart scheduling with availability and booking controls.",
    },
    {
        title: "Medical Records",
        desc: "Secure clinical records, prescriptions and test results.",
    },
    {
        title: "Pharmacy & Laboratory",
        desc: "Integrated inventory and diagnostic workflows.",
    },
    {
        title: "Billing & Insurance",
        desc: "Automated billing, claims and payment processing.",
    },
    {
        title: "Hospital Analytics",
        desc: "Real-time insights for operational decisions.",
    },
];

const securityFeatures = [
    {
        title: "Role-based access",
        desc: "Granular permissions ensure staff only access the data they need.",
    },
    {
        title: "Secure authentication",
        desc: "MFA and SSO provide secure access for every team.",
    },
    {
        title: "Encrypted data",
        desc: "End-to-end encryption protects sensitive healthcare information.",
    },
    {
        title: "Audit logs",
        desc: "Complete visibility into user activity and data access.",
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
   MOTION HELPERS
   Centralized so every section animates consistently: a quiet
   fade + rise on scroll-in, staggered for grids of cards.
   Respects prefers-reduced-motion by disabling movement, not
   just shortening it.
========================================================= */

const fadeUp = (reduce: boolean): Variants => ({
    hidden: { opacity: 0, y: reduce ? 0 : 22 },
    show: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
    },
});

const staggerParent: Variants = {
    hidden: {},
    show: {
        transition: { staggerChildren: 0.08, delayChildren: 0.05 },
    },
};

function Reveal({
                    children,
                    className,
                    as = "div",
                }: {
    children: React.ReactNode;
    className?: string;
    as?: "div" | "section";
}) {
    const reduce = useReducedMotion();
    const Comp = motion[as];
    return (
        <Comp
            className={className}
            variants={fadeUp(!!reduce)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
        >
            {children}
        </Comp>
    );
}

/* =========================================================
   SMOOTH SCROLL (Lenis)
   Initialized once on mount, torn down on unmount. Skips the
   smoothing entirely when the user has reduced motion enabled
   — Lenis still lets native scroll behave normally in that case.
========================================================= */

function useLenis() {
    useEffect(() => {
        const prefersReduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;
        if (prefersReduced) return;

        const lenis = new Lenis({
            duration: 1.1,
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
        <main
            className="min-h-screen overflow-x-clip bg-white font-sans text-[#111827] antialiased"
        >
            {/* =====================================================
          NAVBAR
      ===================================================== */}

            <header className="sticky top-0 z-[100] border-b border-slate-200 bg-white/95 backdrop-blur-xl">
                <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:h-[76px] lg:px-12">
                    {/* Logo */}
                    <Link href="/" className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group" aria-label="MediCore Home">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#0f172a] text-white sm:h-9 sm:w-9 group-hover:bg-[#0f766e] transition-colors">
                            <span className="text-sm font-bold">M</span>
                        </div>

                        <div className="leading-none">
                            <span className="text-[22px] font-bold tracking-[-0.03em] text-[#0f172a] sm:text-[26px] lg:text-[28px]">
                                MediCore
                            </span>

                            <span className="mt-1 hidden text-[8px] font-semibold uppercase tracking-[0.22em] text-slate-400 sm:block">
                                Healthcare Systems
                            </span>
                        </div>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav className="hidden items-center gap-6 lg:flex xl:gap-7">
                        {navigation.map(([label, href]) => (
                            <a
                                key={label}
                                href={href}
                                className="relative py-2 text-[13px] font-medium text-slate-600 transition-colors hover:text-[#0f172a]"
                            >
                                {label}
                            </a>
                        ))}
                    </nav>

                    {/* Desktop CTA */}
                    <div className="hidden items-center gap-3 lg:flex">
                        <Link
                            href="/login"
                            className="py-2 text-[13px] font-semibold text-slate-700 transition-colors hover:text-[#0f172a]"
                        >
                            Sign in
                        </Link>
                        <Link href="/register" passHref>
                            <motion.button
                                whileHover={reduce ? undefined : { scale: 1.03 }}
                                whileTap={reduce ? undefined : { scale: 0.97 }}
                                className="flex items-center gap-2 rounded-[5px] bg-[#0f172a] px-5 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#1e293b]"
                            >
                                Get started
                            </motion.button>
                        </Link>
                    </div>

                    {/* Mobile button */}
                    <button
                        type="button"
                        aria-label="Open menu"
                        aria-expanded={mobileMenu}
                        onClick={() => setMobileMenu((value) => !value)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 lg:hidden"
                    >
                        {mobileMenu ? (
                            <X className="h-5 w-5" />
                        ) : (
                            <Menu className="h-5 w-5" />
                        )}
                    </button>
                </div>

                {/* Mobile Menu */}
                <AnimatePresence initial={false}>
                    {mobileMenu && (
                        <motion.div
                            key="mobile-menu"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: "easeInOut" }}
                            className="overflow-hidden border-t border-slate-200 bg-white lg:hidden"
                        >
                            <nav className="mx-auto flex max-w-[1440px] flex-col px-4 py-4 sm:px-6">
                                {navigation.map(([label, href]) => (
                                    <a
                                        key={label}
                                        href={href}
                                        onClick={() => setMobileMenu(false)}
                                        className="flex items-center justify-between border-b border-slate-100 py-3.5 text-sm font-semibold text-slate-700 hover:text-teal-700 transition-colors"
                                    >
                                        {label}
                                        <ChevronRight className="h-4 w-4 text-slate-400" />
                                    </a>
                                ))}

                                {/* Quick Workspace Portals */}
                                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Workspaces & Portals
                                    </span>
                                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                                        <Link
                                            href="/clinical/dashboard"
                                            onClick={() => setMobileMenu(false)}
                                            className="p-2.5 rounded-lg bg-teal-50 border border-teal-200/60 text-teal-800 text-center hover:bg-teal-100 transition-colors"
                                        >
                                            Clinical Station
                                        </Link>
                                        <Link
                                            href="/portal"
                                            onClick={() => setMobileMenu(false)}
                                            className="p-2.5 rounded-lg bg-blue-50 border border-blue-200/60 text-blue-800 text-center hover:bg-blue-100 transition-colors"
                                        >
                                            Patient Portal
                                        </Link>
                                    </div>
                                </div>

                                <div className="mt-4 flex flex-col gap-2">
                                    <Link href="/login" onClick={() => setMobileMenu(false)}>
                                        <button className="w-full flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white py-3 text-xs font-bold uppercase tracking-wider text-slate-800 hover:bg-slate-50 transition-colors">
                                            Sign in to Account
                                        </button>
                                    </Link>
                                    <Link href="/register" onClick={() => setMobileMenu(false)}>
                                        <button className="w-full flex items-center justify-center gap-2 rounded-md bg-[#0f172a] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 transition-colors">
                                            Get started
                                        </button>
                                    </Link>
                                </div>

                                {/* Clickable Contact in Mobile Menu */}
                                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                    <a href="tel:+917249832504" className="inline-flex items-center gap-1.5 hover:text-teal-700">
                                        <PhoneCall className="w-3.5 h-3.5 text-teal-600" />
                                        <span>+91 724-983-2504</span>
                                    </a>
                                    <a href="mailto:support@medicore.org" className="inline-flex items-center gap-1.5 hover:text-teal-700">
                                        <Mail className="w-3.5 h-3.5 text-teal-600" />
                                        <span>support@medicore.org</span>
                                    </a>
                                </div>
                            </nav>
                        </motion.div>
                    )}
                </AnimatePresence>
            </header>

            {/* =====================================================
          HERO
      ===================================================== */}

            <section className="relative overflow-hidden bg-white">
                <div className="mx-auto max-w-[1440px] px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:px-12 lg:pb-24 lg:pt-14">
                    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
                        {/* Hero copy */}
                        <motion.div
                            initial={{ opacity: 0, y: reduce ? 0 : 24 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                            className="lg:col-span-5"
                        >
                            <h1 className="max-w-[650px] text-balance text-[clamp(2.5rem,8vw,5.25rem)] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#0f172a] sm:leading-[0.98]">
                                Simplifying Healthcare.
                                <br />
                                <span className="text-[#0f766e]">
                                    Connecting Every Department.
                                </span>
                            </h1>

                            <p className="mt-6 max-w-[550px] text-[15px] leading-7 text-slate-500 sm:mt-7 sm:text-[16px]">
                                One secure and scalable platform for patients, clinicians,
                                operations and care.
                             </p>

                            {/* Buttons */}
                            <div className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row">
                                <Link href="/register" passHref >
                                    <motion.button
                                        whileHover={reduce ? undefined : { scale: 1.02 }}
                                        whileTap={reduce ? undefined : { scale: 0.98 }}
                                        className="group flex items-center justify-center gap-2 rounded-[5px] bg-[#0f172a] px-6 py-3.5 text-[12px] font-bold uppercase tracking-[0.08em] text-white shadow-sm transition-colors hover:bg-[#1e293b]"
                                    >
                                        Get started
                                    </motion.button>
                                </Link>

                                <a
                                    href="#features"
                                    className="flex items-center justify-center rounded-[5px] border border-slate-300 bg-white px-6 py-3.5 text-[12px] font-bold uppercase tracking-[0.08em] text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                                >
                                    Explore platform
                                </a>
                            </div>

                            {/* Hero trust */}
                            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-[11px] font-medium text-slate-400">
                                {["Secure", "Scalable", "Unified"].map((item, index) => (
                                    <React.Fragment key={item}>
                                        {index > 0 && (
                                            <span className="hidden h-3 w-px bg-slate-200 sm:block" />
                                        )}

                                        <span className="flex items-center gap-1.5">
                                            <span className="h-1.5 w-1.5 rounded-full bg-[#0f766e] shrink-0" />
                                            {item}
                                        </span>
                                    </React.Fragment>
                                ))}
                            </div>
                        </motion.div>

                        {/* Dashboard */}
                        <motion.div
                            initial={{ opacity: 0, y: reduce ? 0 : 30, scale: reduce ? 1 : 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
                            className="lg:col-span-7"
                        >
                            <div className="relative">
                                <div className="absolute -inset-6 rounded-[40px] bg-slate-200/40 blur-3xl" />

                                <div className="relative overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.10)]">
                                    {/* Dashboard top bar */}
                                    <div className="flex h-[56px] items-center justify-between border-b border-slate-200 px-3.5 sm:h-[62px] sm:px-6">
                                        <div className="flex items-center gap-2.5 sm:gap-3">
                                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0f172a] text-white sm:h-8 sm:w-8">
                                                <Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                            </div>

                                            <div>
                                                <p className="text-[12px] font-semibold text-slate-800 sm:text-[13px]">
                                                    General Hospital
                                                </p>

                                                <p className="mt-0.5 hidden text-[10px] text-slate-400 sm:block">
                                                    Hospital Operations
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3 text-slate-400 sm:gap-4">
                                            <Search className="h-4 w-4" />
                                            <Bell className="h-4 w-4" />
                                            <div className="h-7 w-7 rounded-full border border-slate-200 bg-slate-100" />
                                        </div>
                                    </div>

                                    {/* Metrics */}
                                    <motion.div
                                        variants={staggerParent}
                                        initial="hidden"
                                        whileInView="show"
                                        viewport={{ once: true, margin: "-40px" }}
                                        className="grid grid-cols-2 gap-2.5 p-3.5 sm:grid-cols-4 sm:gap-3 sm:p-5"
                                    >
                                        {[
                                            ["TOTAL PATIENTS", "1,248", "+5.2%"],
                                            ["APPOINTMENTS", "142", "12 Today"],
                                            ["AVAILABLE BEDS", "36", "of 250"],
                                            ["REVENUE", "$42k", "+1.8%"],
                                        ].map(([title, value, sub]) => (
                                            <motion.div
                                                key={title}
                                                variants={fadeUp(!!reduce)}
                                                className="rounded-[6px] border border-slate-200 bg-white p-3 sm:p-4"
                                            >
                                                <p className="text-[8.5px] font-bold uppercase tracking-[0.08em] text-slate-400 sm:text-[10px]">
                                                    {title}
                                                </p>

                                                <p className="mt-2 text-[19px] font-bold tracking-[-0.03em] text-[#0f172a] sm:text-[25px]">
                                                    {value}
                                                </p>

                                                <p className="mt-1 text-[10px] font-medium text-[#0f766e]">
                                                    {sub}
                                                </p>
                                            </motion.div>
                                        ))}
                                    </motion.div>

                                    {/* Dashboard body */}
                                    <div className="grid gap-3.5 px-3.5 pb-3.5 sm:grid-cols-[1.6fr_1fr] sm:gap-4 sm:px-5 sm:pb-5">
                                        {/* Schedule */}
                                        <div className="overflow-hidden rounded-[6px] border border-slate-200">
                                            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
                                                <p className="text-[13px] font-semibold text-slate-800">
                                                    Today&apos;s Schedule
                                                </p>

                                                <span className="text-[10px] text-slate-400">
                                                    View all
                                                </span>
                                            </div>

                                            <div className="overflow-x-auto">
                                                <div className="min-w-[390px]">
                                                    <div className="grid grid-cols-[65px_1.2fr_1fr_1fr] border-b border-slate-100 bg-slate-50 px-3 py-2 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                                                        <span>Time</span>
                                                        <span>Patient</span>
                                                        <span>Doctor</span>
                                                        <span>Department</span>
                                                    </div>

                                                    {[
                                                        ["09:00 AM", "Sarah Jenkins", "Dr. Smith", "Cardiology"],
                                                        ["09:30 AM", "Michael Chen", "Dr. Lee", "Neurology"],
                                                        ["10:00 AM", "Emily Davis", "Dr. Smith", "Cardiology"],
                                                    ].map(([time, patient, doctor, department]) => (
                                                        <div
                                                            key={time}
                                                            className="grid grid-cols-[65px_1.2fr_1fr_1fr] border-b border-slate-100 px-3 py-3 text-[10px] text-slate-600 last:border-0 sm:text-[11px]"
                                                        >
                                                            <span className="text-slate-400">{time}</span>
                                                            <span className="font-medium text-slate-700">
                                                                {patient}
                                                            </span>
                                                            <span>{doctor}</span>
                                                            <span>{department}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Recent patients */}
                                        <div className="rounded-[6px] border border-slate-200">
                                            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
                                                <p className="text-[13px] font-semibold text-slate-800">
                                                    Recent Patients
                                                </p>

                                                <span className="text-[14px] text-slate-400">•••</span>
                                            </div>

                                            <div className="space-y-4 p-4">
                                                {[
                                                    ["SJ", "Sarah Jenkins", "P-98234"],
                                                    ["MC", "Michael Chen", "P-98235"],
                                                    ["ED", "Emily Davis", "P-98236"],
                                                ].map(([initials, name, id]) => (
                                                    <div key={id} className="flex items-center gap-3">
                                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                                                            {initials}
                                                        </div>

                                                        <div className="min-w-0">
                                                            <p className="truncate text-[11px] font-semibold text-slate-700">
                                                                {name}
                                                            </p>

                                                            <p className="mt-0.5 text-[9px] text-slate-400">
                                                                ID: {id}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* =====================================================
          TRUST BAR
      ===================================================== */}

            <section className="border-y border-slate-200 bg-[#f8fafc]">
                <div className="mx-auto grid max-w-[1440px] grid-cols-2 divide-x divide-y divide-slate-200 sm:grid-cols-4 sm:divide-y-0">
                    {[
                        ["99.99%", "Uptime"],
                        ["Secure", "By design"],
                        ["Scalable", "Infrastructure"],
                        ["Multi-hospital", "Ready"],
                    ].map(([value, label]) => (
                        <div
                            key={label}
                            className="flex flex-col items-center justify-center text-center px-3 py-5 sm:py-6"
                        >
                            <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-slate-700 sm:text-[14px]">
                                {value}
                            </p>

                            <p className="mt-0.5 text-[10px] text-slate-400 sm:text-[11px]">
                                {label}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* =====================================================
          FEATURES
      ===================================================== */}

            <section
                id="features"
                className="scroll-mt-20 bg-white py-16 sm:py-24 lg:py-28"
            >
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
                    <Reveal className="mx-auto max-w-2xl text-center">
                        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0f766e]">
                            Platform
                        </p>

                        <h2 className="mt-3 text-balance text-[clamp(1.75rem,6vw,3rem)] font-bold leading-tight tracking-[-0.04em] text-[#0f172a]">
                            Everything Your Hospital Needs
                        </h2>

                        <p className="mx-auto mt-4 max-w-xl text-[13px] leading-6 text-slate-500 sm:text-[14px]">
                            Comprehensive modules designed for every department, unified in
                            one logical platform.
                        </p>
                    </Reveal>

                    <motion.div
                        variants={staggerParent}
                        initial="hidden"
                        whileInView="show"
                        viewport={{ once: true, margin: "-60px" }}
                        className="mt-10 grid overflow-hidden rounded-[8px] border border-slate-200 bg-slate-200 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3"
                    >
                        {features.map((feature) => (
                            <motion.article
                                key={feature.title}
                                variants={fadeUp(!!reduce)}
                                whileHover={reduce ? undefined : { y: -3 }}
                                className="group bg-white p-6 transition-colors duration-200 hover:bg-slate-50 sm:p-7"
                            >
                                <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-slate-900 sm:text-[16px]">
                                    {feature.title}
                                </h3>

                                <p className="mt-2 max-w-sm text-[12px] leading-6 text-slate-500 sm:text-[13px]">
                                    {feature.desc}
                                </p>
                            </motion.article>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* =====================================================
          SECURITY
      ===================================================== */}

            <section
                id="security"
                className="scroll-mt-20 bg-white py-16 sm:py-24 lg:py-28"
            >
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
                    <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
                        {/* Security intro */}
                        <Reveal className="relative overflow-hidden rounded-[8px] bg-[#0f172a] p-7 text-white sm:p-9 lg:col-span-5 lg:p-10">
                            <div className="relative">
                                <div className="flex h-11 w-11 items-center justify-center rounded-[7px] border border-white/10 bg-white/5">
                                    <Shield className="h-5 w-5 text-[#5eead4]" />
                                </div>

                                <p className="mt-10 text-[11px] font-bold uppercase tracking-[0.18em] text-[#5eead4] sm:mt-14">
                                    Security
                                </p>

                                <h2 className="mt-3 max-w-sm text-balance text-[clamp(1.75rem,5vw,2.7rem)] font-bold leading-tight tracking-[-0.035em]">
                                    Built for Healthcare Security
                                </h2>

                                <p className="mt-5 max-w-md text-[12px] leading-6 text-slate-400 sm:text-[13px]">
                                    Enterprise-grade security is built into every layer, from
                                    identity to infrastructure and data protection.
                                </p>
                            </div>
                        </Reveal>

                        {/* Security cards */}
                        <motion.div
                            variants={staggerParent}
                            initial="hidden"
                            whileInView="show"
                            viewport={{ once: true, margin: "-60px" }}
                            className="grid gap-3 sm:grid-cols-2 lg:col-span-7"
                        >
                            {securityFeatures.map((feature) => (
                                <motion.article
                                    key={feature.title}
                                    variants={fadeUp(!!reduce)}
                                    whileHover={reduce ? undefined : { y: -3 }}
                                    className="rounded-[8px] border border-slate-200 bg-[#f8fafc] p-5 transition-shadow duration-200 hover:shadow-sm sm:p-6"
                                >
                                    <h3 className="text-[14px] font-semibold text-slate-900 sm:text-[15px]">
                                        {feature.title}
                                    </h3>

                                    <p className="mt-2 text-[11px] leading-5 text-slate-500 sm:text-[12px]">
                                        {feature.desc}
                                    </p>
                                </motion.article>
                            ))}
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* =====================================================
          ARCHITECTURE
      ===================================================== */}

            <section
                id="architecture"
                className="scroll-mt-20 border-y border-slate-200 bg-[#f8fafc] py-16 sm:py-24 lg:py-28"
            >
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
                    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
                        {/* Text */}
                        <Reveal className="lg:col-span-4">
                            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0f766e]">
                                Architecture
                            </p>

                            <h2 className="mt-3 text-balance text-[clamp(1.75rem,6vw,3rem)] font-bold leading-[1.08] tracking-[-0.04em] text-[#0f172a]">
                                One Platform.
                                <br />
                                Every Workflow.
                            </h2>

                            <p className="mt-5 max-w-md text-[13px] leading-6 text-slate-500 sm:text-[14px]">
                                Built on a robust microservices architecture that keeps
                                departments, systems and data connected.
                            </p>

                            <div className="mt-7 space-y-3.5">
                                {[
                                    "Centralized Data Hub",
                                    "Microservices Scalability",
                                    "Interoperable API Layer",
                                ].map((item) => (
                                    <div key={item} className="flex items-center gap-2.5">
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#0f766e] shrink-0" />

                                        <span className="text-[12px] font-medium text-slate-600">
                                            {item}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </Reveal>

                        {/* Architecture diagram */}
                        <Reveal className="lg:col-span-8">
                            <div className="rounded-[8px] border border-slate-200 bg-white p-5 sm:p-7 lg:p-9">
                                <div className="grid items-center gap-4 md:grid-cols-[1fr_180px_1fr]">
                                    {/* Left */}
                                    <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                                        {[
                                            "Patients",
                                            "Doctors",
                                        ].map((label) => (
                                            <div
                                                key={label}
                                                className="flex min-h-[72px] items-center justify-center rounded-[7px] border border-slate-200 bg-white px-4 sm:min-h-[76px]"
                                            >
                                                <span className="text-[12px] font-semibold text-slate-700 sm:text-[13px]">
                                                    {label}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Core */}
                                    <motion.div
                                        whileHover={reduce ? undefined : { scale: 1.04 }}
                                        className="order-first flex flex-col items-center md:order-none"
                                    >
                                        <div className="flex h-[72px] w-[72px] items-center justify-center rounded-[12px] bg-[#0f172a] text-white shadow-lg sm:h-[82px] sm:w-[82px]">
                                            <Cpu className="h-7 w-7 sm:h-8 sm:w-8" />
                                        </div>

                                        <p className="mt-4 text-[14px] font-semibold text-slate-800">
                                            MediCore Core
                                        </p>

                                        <p className="mt-1 text-center text-[9px] uppercase tracking-[0.12em] text-slate-400">
                                            Central Event Bus & API Gateway
                                        </p>
                                    </motion.div>

                                    {/* Right */}
                                    <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                                        {[
                                            "Departments",
                                            "Administration",
                                        ].map((label) => (
                                            <div
                                                key={label}
                                                className="flex min-h-[72px] items-center justify-center rounded-[7px] border border-slate-200 bg-white px-4 sm:min-h-[76px]"
                                            >
                                                <span className="text-[12px] font-semibold text-slate-700 sm:text-[13px]">
                                                    {label}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </Reveal>
                    </div>
                </div>
            </section>

            {/* =====================================================
          CTA
      ===================================================== */}

            <section
                id="contact"
                className="scroll-mt-20 border-t border-slate-200 bg-[#f8fafc] py-16 sm:py-24 lg:py-28"
            >
                <Reveal className="mx-auto max-w-[1440px] px-4 text-center sm:px-6 lg:px-12">
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0f766e]">
                        MediCore Inpatient & Hospital Network
                    </p>

                    <h2 className="mx-auto mt-3 max-w-2xl text-balance text-[clamp(1.9rem,7vw,3.5rem)] font-bold leading-[1.08] tracking-[-0.045em] text-[#0f172a]">
                        Build a Better Hospital
                        <br className="hidden sm:block" /> Experience.
                    </h2>

                    <p className="mx-auto mt-5 max-w-xl text-[13px] leading-6 text-slate-500 sm:text-[14px]">
                        Bring your hospital&apos;s operations together on one modern
                        platform. Reduce complexity and focus on what matters most:
                        patient care.
                    </p>

                    {/* Direct Clickable Contact Cards (Light Theme) */}
                    <div className="mt-10 mx-auto max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
                        <a
                            href="tel:+917249832504"
                            className="flex items-center gap-3.5 p-4 rounded-xl bg-white border border-slate-200 shadow-sm hover:border-teal-500 hover:shadow-md transition-all group"
                        >
                            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center group-hover:bg-teal-600 group-hover:text-white transition-colors shrink-0">
                                <PhoneCall className="w-5 h-5" />
                            </div>
                            <div>
                                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    Direct Hotline
                                </span>
                                <span className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                                    +91 724-983-2504
                                </span>
                            </div>
                        </a>

                        <a
                            href="mailto:support@medicore.org"
                            className="flex items-center gap-3.5 p-4 rounded-xl bg-white border border-slate-200 shadow-sm hover:border-teal-500 hover:shadow-md transition-all group"
                        >
                            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center group-hover:bg-teal-600 group-hover:text-white transition-colors shrink-0">
                                <Mail className="w-5 h-5" />
                            </div>
                            <div>
                                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    Clinical Support
                                </span>
                                <span className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                                    support@medicore.org
                                </span>
                            </div>
                        </a>
                    </div>

                    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                        <Link href="/register" passHref>
                            <motion.button
                                whileHover={reduce ? undefined : { scale: 1.03 }}
                                whileTap={reduce ? undefined : { scale: 0.97 }}
                                className="inline-flex items-center gap-2 rounded-[5px] bg-[#0f172a] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.1em] text-white shadow-md transition-colors hover:bg-[#1e293b]"
                            >
                                Get started
                            </motion.button>
                        </Link>

                        <Link href="/clinical/dashboard">
                            <button
                                type="button"
                                className="inline-flex items-center gap-2 rounded-[5px] bg-white border border-slate-200 px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
                            >
                                Doctor & Nurse Terminal
                            </button>
                        </Link>
                    </div>
                </Reveal>
            </section>

            {/* =====================================================
          FOOTER
      ===================================================== */}

            <footer className="border-t border-slate-200 bg-white">
                <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-7 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-12">
                    <div>
                        <Link href="/" className="text-[22px] font-bold tracking-[-0.02em] text-[#0f172a] hover:text-teal-700 transition-colors">
                            MediCore
                        </Link>

                        <p className="mt-1 text-[9px] text-slate-400">
                            © {new Date().getFullYear()} MediCore Systems Inc. All rights reserved.
                        </p>
                    </div>

                    {/* Footer Contact Quick-links */}
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] text-slate-500">
                        <a
                            href="tel:+917249832504"
                            className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                        >
                            <PhoneCall className="w-3 h-3 text-teal-600" />
                            <span>+91 724-983-2504</span>
                        </a>

                        <a
                            href="mailto:support@medicore.org"
                            className="inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                        >
                            <Mail className="w-3 h-3 text-teal-600" />
                            <span>support@medicore.org</span>
                        </a>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-medium text-slate-500">
                        <button
                            type="button"
                            onClick={() => setActiveLegalModal("privacy")}
                            className="hover:text-slate-800 transition-colors cursor-pointer"
                        >
                            Privacy Policy
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveLegalModal("terms")}
                            className="hover:text-slate-800 transition-colors cursor-pointer"
                        >
                            Terms of Service
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveLegalModal("security")}
                            className="hover:text-slate-800 transition-colors cursor-pointer"
                        >
                            Security & HIPAA
                        </button>

                        <Link href="/admin/login" className="font-semibold text-slate-600 hover:text-teal-700">
                            Admin Portal
                        </Link>

                        <Link href="/portal" className="font-semibold text-slate-600 hover:text-blue-700">
                            Patient Portal
                        </Link>
                    </div>
                </div>
            </footer>

            {/* =====================================================
          LIGHT-THEMED LEGAL / COMPLIANCE MODAL
      ===================================================== */}
            <AnimatePresence>
                {activeLegalModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto"
                        onClick={() => setActiveLegalModal(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 15 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 15 }}
                            className="relative w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl text-left"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                                        MediCore Healthcare Legal
                                    </span>
                                    <h3 className="text-xl font-bold text-slate-900">
                                        {activeLegalModal === "privacy" && "Privacy Policy & Patient Confidentiality"}
                                        {activeLegalModal === "terms" && "Terms of Clinical Service"}
                                        {activeLegalModal === "security" && "Security, Encryption & HIPAA Compliance"}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setActiveLegalModal(null)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                                    aria-label="Close modal"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="space-y-4 text-xs sm:text-sm text-slate-600 max-h-[60vh] overflow-y-auto pr-1">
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
                                            Multi-factor authentication (MFA), QR badge cryptographic verification, and outbox event streaming guarantee audit readiness across all distributed hospital microservices.
                                        </p>
                                    </>
                                )}
                            </div>

                            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setActiveLegalModal(null)}
                                    className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs tracking-wide uppercase transition-colors"
                                >
                                    Understood & Close
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </main>
    );
}

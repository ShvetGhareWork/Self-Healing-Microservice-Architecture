'use client';

import React, { useState, useRef, ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    UserPlus, X, Camera, ShieldCheck, ChevronDown, Check,
    Stethoscope, Activity, Microscope, Briefcase, FileCheck, FlaskConical,
    Search, ArrowRight, ArrowLeft, Sparkles, CheckCircle2,
    Calendar, Phone, Mail, User, Building, Award, Key, QrCode, Trash2
} from 'lucide-react';
import { createStaff, CreateStaffPayload } from '../../lib/api/staffApi';

export interface StaffMember {
    name: string;
    email: string;
    id: string;
    role: string;
    roleColor: string;
    dept: string;
    subDept: string;
    status: string;
    statusColor?: string;
    statusDot?: string;
    date: string;
    initials: string;
    avatarUrl?: string;
}

interface AddMedicModalProps {
    isOpen: boolean;
    onClose: () => void;
    onStaffAdded?: (newStaff: StaffMember) => void;
}

export function AddMedicModal({ isOpen, onClose, onStaffAdded }: AddMedicModalProps) {
    const [step, setStep] = useState(1);
    const [direction, setDirection] = useState(1); // 1 = next, -1 = prev
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [createdStaffResult, setCreatedStaffResult] = useState<any | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Form State
    const [formData, setFormData] = useState({
        fullName: 'Dr. Marcus Vance',
        email: 'm.vance@medicore.org',
        phone: '+1 (555) 234-8901',
        dob: '1985-04-12',
        role: 'Doctor',
        department: 'Cardiology & Vascular Surgery',
        designation: 'Senior Physician / Attending Care',
        reportingTo: 'Dr. Eleanor Vance (Chief Medical Officer)',
        accessLevel: 'Elevated Access',
        loginMethod: 'Badge / QR Login',
        shiftSchedule: 'Full-Time (Day Shift)',
        confirmed: false
    });

    const steps = [
        { id: 1, label: 'Basic Info', title: 'Basic Information' },
        { id: 2, label: 'Role & Dept', title: 'Role & Department' },
        { id: 3, label: 'Access', title: 'Access & Security' },
        { id: 4, label: 'Review', title: 'Review & Verification' }
    ];

    const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = URL.createObjectURL(file);
            setAvatarPreview(url);
        }
    };

    const handleNext = () => {
        if (step < 4) {
            setDirection(1);
            setStep(s => s + 1);
            setErrorMessage(null);
        }
    };

    const handleBack = () => {
        if (step > 1) {
            setDirection(-1);
            setStep(s => s - 1);
            setErrorMessage(null);
        }
    };

    const handleFinalSubmit = async () => {
        setErrorMessage(null);
        setIsGenerating(true);

        const roleMap: Record<string, string> = {
            Doctor: 'DOCTOR',
            Nurse: 'NURSE',
            Pathologist: 'PATHOLOGIST',
            'Insurance Coord.': 'INSURANCE_COORDINATOR',
            Administrative: 'ADMINISTRATIVE',
            'Lab Technician': 'LAB_TECHNICIAN'
        };

        const accessLevelMap: Record<string, string> = {
            'Elevated Access': 'ELEVATED',
            'Clinical Staff Access': 'STANDARD',
            'Administrative Access': 'STANDARD',
            'Read-Only Medical Access': 'STANDARD'
        };

        const loginMethodMap: Record<string, string> = {
            'Badge / QR Login': 'BADGE_QR',
            'Single Sign-On (SSO)': 'PASSWORD',
            'FIDO2 Hardware Key': 'PASSWORD'
        };

        const payload: CreateStaffPayload = {
            fullName: formData.fullName,
            email: formData.email,
            contactNumber: formData.phone,
            dateOfBirth: formData.dob,
            role: roleMap[formData.role] || 'DOCTOR',
            department: formData.department,
            designation: formData.designation,
            reportingToId: null,
            accessLevel: accessLevelMap[formData.accessLevel] || 'ELEVATED',
            loginMethod: loginMethodMap[formData.loginMethod] || 'BADGE_QR',
            temporaryPassword: 'TempPassword123!',
            photoUrl: avatarPreview || undefined
        };

        try {
            const result = await createStaff(payload);
            setCreatedStaffResult(result);
            setIsGenerating(false);
            setIsSuccess(true);

            // Generate initials
            const nameParts = (result.fullName || formData.fullName).replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.|Prof\.)\s*/i, '').trim().split(' ');
            const initials = nameParts.length >= 2
                ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
                : (result.fullName || formData.fullName).slice(0, 2).toUpperCase();

            // Generate Role Color
            const roleColorMap: Record<string, string> = {
                Doctor: 'bg-teal-50 text-teal-700 border border-teal-200/60',
                Nurse: 'bg-indigo-50 text-indigo-700 border border-indigo-200/60',
                Pathologist: 'bg-blue-50 text-blue-700 border border-blue-200/60',
                'Insurance Coord.': 'bg-amber-50 text-amber-700 border border-amber-200/60',
                Administrative: 'bg-purple-50 text-purple-700 border border-purple-200/60',
                'Lab Technician': 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
            };

            const newStaff: StaffMember = {
                name: result.fullName || formData.fullName,
                email: result.email || formData.email,
                id: result.staffId,
                role: formData.role,
                roleColor: roleColorMap[formData.role] || 'bg-slate-100 text-slate-700',
                dept: (result.department || formData.department).split('&')[0].trim(),
                subDept: result.designation || formData.designation,
                status: 'Active',
                date: 'Just Now',
                initials: initials,
                avatarUrl: avatarPreview || undefined
            };

            setTimeout(() => {
                if (onStaffAdded) onStaffAdded(newStaff);
                handleReset();
                onClose();
            }, 2500);
        } catch (err: any) {
            console.error("Error creating staff:", err);
            setIsGenerating(false);
            setErrorMessage(err.message || 'Failed to create staff member.');
        }
    };

    const handleReset = () => {
        setStep(1);
        setIsSuccess(false);
        setIsGenerating(false);
        setErrorMessage(null);
        setCreatedStaffResult(null);
    };

    const stepVariants = {
        enter: {
            opacity: 0,
            y: 4
        },
        center: {
            opacity: 1,
            y: 0
        },
        exit: {
            opacity: 0,
            y: -4
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/40 overflow-y-auto">
                    {/* BACKDROP OVERLAY */}
                    <div
                        className="fixed inset-0 cursor-pointer"
                        onClick={onClose}
                    />

                    {/* CENTERED FLOATING MODAL DIALOG */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        className="relative z-10 w-full max-w-4xl bg-white border border-[#D1D5DB] rounded-[3px] shadow-xl flex flex-col h-[82vh] min-h-[580px] max-h-[800px] overflow-hidden my-auto"
                    >
                        {/* 1. TOP HEADER */}
                        <div className="px-6 pt-5 pb-3 border-b border-[#E5E7EB] shrink-0 bg-white">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-mono tracking-wider text-[#6B7280] uppercase">
                                    MEDICORE HOSPITAL INFORMATION SYSTEM • STAFF REGISTRY
                                </span>
                                <button
                                    onClick={onClose}
                                    className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[3px] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                                    aria-label="Close dialog"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            <h2 className="text-[17px] font-bold text-[#111827]">Add Staff Member</h2>
                            <p className="text-[12px] text-[#6B7280] mt-0.5">
                                Step {step} of 4 — {steps[step - 1].title}
                            </p>

                            {/* Step Stepper Tabs */}
                            <div className="mt-3.5 border-b border-[#E5E7EB] flex items-center gap-5 overflow-x-auto pb-0.5">
                                {steps.map((s) => {
                                    const isActive = step === s.id;
                                    const isCompleted = step > s.id;
                                    return (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() => {
                                                if (s.id < step) {
                                                    setDirection(-1);
                                                    setStep(s.id);
                                                }
                                            }}
                                            disabled={s.id > step}
                                            className={`pb-1.5 text-[12px] font-medium whitespace-nowrap transition-colors border-b-2 cursor-pointer ${
                                                isActive
                                                    ? 'border-[#2563EB] text-[#2563EB] font-semibold'
                                                    : isCompleted
                                                        ? 'border-[#D1D5DB] text-[#374151] hover:text-[#111827]'
                                                        : 'border-transparent text-[#9CA3AF] cursor-not-allowed'
                                            }`}
                                        >
                                            <span className="font-mono mr-1">[{s.id}]</span>
                                            {s.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 2. SCROLLABLE STEP FORM BODY */}
                        <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-5 bg-white text-[13px]">
                            {errorMessage && (
                                <div className="mb-4 p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
                                    <span>{errorMessage}</span>
                                    <button onClick={() => setErrorMessage(null)} className="text-[#DC2626] hover:underline cursor-pointer">
                                        <X size={14} />
                                    </button>
                                </div>
                            )}

                            <AnimatePresence custom={direction} mode="wait">
                                {isSuccess ? (
                                    <motion.div
                                        key="success"
                                        initial={{ opacity: 0, scale: 0.98 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="py-10 flex flex-col items-center justify-center text-center space-y-4"
                                    >
                                        <div className="w-14 h-14 rounded-full bg-[#F0FDF4] border border-[#86EFAC] text-[#16A34A] flex items-center justify-center">
                                            <CheckCircle2 size={32} />
                                        </div>
                                        <div>
                                            <h3 className="text-[17px] font-bold text-[#111827]">Staff Member Registered</h3>
                                            <p className="text-[12px] text-[#6B7280] mt-1">
                                                Digital credentials and registry entry for <strong>{formData.fullName}</strong> provisioned successfully.
                                            </p>
                                        </div>

                                        {createdStaffResult && (
                                            <div className="p-4 rounded-[3px] border border-[#E5E7EB] bg-[#F9FAFB] text-left w-full max-w-lg space-y-2 text-[12px]">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#6B7280]">System Staff ID:</span>
                                                    <span className="font-mono font-bold text-[#111827]">{createdStaffResult.staffId}</span>
                                                </div>
                                                {createdStaffResult.badgeToken && (
                                                    <div className="flex items-center justify-between pt-1.5 border-t border-[#E5E7EB]">
                                                        <span className="text-[#6B7280]">Badge Token:</span>
                                                        <span className="font-mono text-[#374151] truncate max-w-[260px]">{createdStaffResult.badgeToken}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </motion.div>
                                ) : (
                                    <motion.div
                                        key={step}
                                        custom={direction}
                                        variants={stepVariants}
                                        initial="enter"
                                        animate="center"
                                        exit="exit"
                                        transition={{ duration: 0.15, ease: 'easeInOut' }}
                                        className="space-y-4"
                                    >
                                        {/* STEP 1: BASIC INFO */}
                                        {step === 1 && (
                                            <div className="space-y-4">
                                                {/* Profile Portrait Upload */}
                                                <div className="p-3.5 border border-[#E5E7EB] rounded-[3px] bg-[#F9FAFB] flex items-center gap-4">
                                                    <input
                                                        type="file"
                                                        ref={fileInputRef}
                                                        onChange={handlePhotoUpload}
                                                        accept="image/*"
                                                        className="hidden"
                                                    />
                                                    <div
                                                        onClick={() => fileInputRef.current?.click()}
                                                        className="relative w-16 h-20 rounded-[3px] border border-dashed border-[#D1D5DB] hover:border-[#2563EB] bg-white flex flex-col items-center justify-center text-[#6B7280] hover:text-[#2563EB] cursor-pointer transition-colors shrink-0 overflow-hidden"
                                                    >
                                                        {avatarPreview ? (
                                                            <>
                                                                <img
                                                                    src={avatarPreview}
                                                                    alt="Preview"
                                                                    className="w-full h-full object-cover"
                                                                />
                                                                <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                                                    <Camera size={14} />
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Camera size={18} />
                                                                <span className="text-[9px] font-medium mt-1">Photo</span>
                                                            </>
                                                        )}
                                                    </div>

                                                    <div className="flex-1 text-[12px]">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-semibold text-[#111827]">Staff Badge Portrait</span>
                                                            <span className="text-[10px] text-[#6B7280]">(Optional)</span>
                                                            {avatarPreview && (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setAvatarPreview(null);
                                                                    }}
                                                                    className="text-[11px] text-[#DC2626] hover:underline ml-auto cursor-pointer"
                                                                >
                                                                    Remove
                                                                </button>
                                                            )}
                                                        </div>
                                                        <p className="text-[11px] text-[#6B7280] mt-0.5 leading-relaxed">
                                                            Accepts JPG, PNG up to 5MB. Laser-encoded onto clinician RFID credential badge.
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Full Name & Hospital Domain Email */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Full Legal Name <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={formData.fullName}
                                                            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                                            placeholder="e.g. Dr. Marcus Vance"
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Hospital Domain Email <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <input
                                                            type="email"
                                                            value={formData.email}
                                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                                            placeholder="m.vance@medicore.org"
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Phone and Date of Birth */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Contact Number
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={formData.phone}
                                                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                            placeholder="+1 (555) 234-8901"
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Date of Birth
                                                        </label>
                                                        <input
                                                            type="date"
                                                            value={formData.dob}
                                                            onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>
                                                </div>

                                                {/* HIPAA Notice Box */}
                                                <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] text-[11px] text-[#4B5563]">
                                                    <strong className="font-semibold text-[#111827]">HIPAA & NPI Compliance:</strong> Contact details are handled in accordance with hospital staff registry encryption protocols.
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 2: ROLE & DEPARTMENT */}
                                        {step === 2 && (
                                            <div className="space-y-3">
                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Select Primary Role <span className="text-[#DC2626]">*</span>
                                                    </label>
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                                        {[
                                                            { role: 'Doctor', desc: 'Attending / Fellow' },
                                                            { role: 'Nurse', desc: 'RN, NP, Triage Lead' },
                                                            { role: 'Pathologist', desc: 'Diagnostics & Biopsy' },
                                                            { role: 'Insurance Coord.', desc: 'Claims & Prior-Auth' },
                                                            { role: 'Administrative', desc: 'Ward & Clinic Admin' },
                                                            { role: 'Lab Technician', desc: 'Specimen Analysis' }
                                                        ].map((item) => {
                                                            const isSelected = formData.role === item.role;
                                                            return (
                                                                <button
                                                                    key={item.role}
                                                                    type="button"
                                                                    onClick={() => setFormData({ ...formData, role: item.role })}
                                                                    className={`p-2 rounded-[3px] border text-left transition-colors cursor-pointer ${
                                                                        isSelected
                                                                            ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1E3A8A]'
                                                                            : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-[12px] font-semibold">{item.role}</span>
                                                                        {isSelected && (
                                                                            <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
                                                                        )}
                                                                    </div>
                                                                    <span className="text-[10px] text-[#6B7280] block truncate mt-0.5">{item.desc}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Department <span className="text-[#DC2626]">*</span>
                                                        </label>
<<<<<<< Updated upstream
                                                        <div className="relative">
                                                            <select
                                                                value={formData.department}
                                                                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 appearance-none transition-all pr-8 cursor-pointer"
                                                            >
                                                                <option value="Cardiology & Vascular Surgery">Cardiology & Vascular</option>
                                                                <option value="General Medicine">General Medicine</option>
                                                                <option value="Emergency Care">Emergency Care</option>
                                                                <option value="Neurology">Neurology</option>
                                                                <option value="Orthopedics">Orthopedics</option>
                                                                <option value="Pathology & Diagnostics">Pathology & Diagnostics</option>
                                                                <option value="Pediatrics">Pediatrics</option>
                                                                <option value="Radiology & Imaging">Radiology & Imaging</option>
                                                            </select>
                                                            <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                        </div>
=======
                                                        <select
                                                            value={formData.department}
                                                            onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                                            className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                        >
                                                            <option value="">Select Department...</option>
                                                            <option value="Cardiology & Vascular Surgery">Cardiology & Vascular</option>
                                                            <option value="General Medicine">General Medicine</option>
                                                            <option value="Emergency Care">Emergency Care</option>
                                                            <option value="Neurology">Neurology</option>
                                                            <option value="Orthopedics">Orthopedics</option>
                                                            <option value="Pathology & Diagnostics">Pathology & Diagnostics</option>
                                                            <option value="Pediatrics">Pediatrics</option>
                                                            <option value="Radiology & Imaging">Radiology & Imaging</option>
                                                        </select>
>>>>>>> Stashed changes
                                                    </div>

                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Designation / Title <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={formData.designation}
                                                            onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                                                            placeholder="Senior Attending Physician"
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>
                                                </div>

                                                <div>
<<<<<<< Updated upstream
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <label className="text-xs font-semibold text-slate-800">
                                                            Reporting Supervisor
                                                        </label>
                                                        <span className="text-[11px] text-slate-400">Optional clinical lead</span>
                                                    </div>
                                                    <div className="relative">
                                                        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                                        <input
                                                            type="text"
                                                            value={formData.reportingTo}
                                                            onChange={(e) => setFormData({ ...formData, reportingTo: e.target.value })}
                                                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 transition-all"
                                                        />
                                                    </div>
=======
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Reporting Supervisor (Optional)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formData.reportingTo}
                                                        onChange={(e) => setFormData({ ...formData, reportingTo: e.target.value })}
                                                        placeholder="Clinical lead / department head..."
                                                        className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                    />
>>>>>>> Stashed changes
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 3: ACCESS & SECURITY */}
                                        {step === 3 && (
                                            <div className="space-y-3">
                                                <div className="p-2.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] text-[12px] text-[#4B5563]">
                                                    <strong className="text-[#111827] font-semibold">Automated Credential Provisioning:</strong> A unique Staff ID, laser-encoded RFID identity profile, and hospital EHR key will be provisioned.
                                                </div>

                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        EHR Access Level
                                                    </label>
                                                    <select
                                                        value={formData.accessLevel}
                                                        onChange={(e) => setFormData({ ...formData, accessLevel: e.target.value })}
                                                        className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                    >
                                                        <option value="Elevated Access">Elevated Access (EHR Orders, Prescriptions, Records)</option>
                                                        <option value="Clinical Staff Access">Clinical Staff Access (Standard EHR & Charting)</option>
                                                        <option value="Administrative Access">Administrative Access (Billing & Patient Check-in)</option>
                                                        <option value="Read-Only Medical Access">Read-Only Medical Access</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Preferred Login & Badge Verification
                                                    </label>
                                                    <select
                                                        value={formData.loginMethod}
                                                        onChange={(e) => setFormData({ ...formData, loginMethod: e.target.value })}
                                                        className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                    >
                                                        <option value="Badge / QR Login">Badge RFID + PIN Verification</option>
                                                        <option value="FIDO2 Hardware Key">FIDO2 Hardware USB Key + Biometrics</option>
                                                        <option value="Single Sign-On (SSO)">Hospital Okta SSO + MFA Authenticator</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Primary Shift Schedule
                                                    </label>
                                                    <select
                                                        value={formData.shiftSchedule}
                                                        onChange={(e) => setFormData({ ...formData, shiftSchedule: e.target.value })}
                                                        className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                    >
                                                        <option value="Full-Time (Day Shift)">Full-Time (Day Shift: 08:00 - 17:00)</option>
                                                        <option value="Full-Time (Night Shift)">Full-Time (Night Shift: 20:00 - 08:00)</option>
                                                        <option value="Rotational On-Call">Rotational On-Call Emergency</option>
                                                        <option value="Part-Time Consultant">Part-Time Consultant</option>
                                                    </select>
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 4: REVIEW & CONFIRMATION */}
                                        {step === 4 && (
<<<<<<< Updated upstream
                                            <div className="space-y-5">
                                                {/* Digital RFID Badge Preview Card */}
                                                <div className="p-4 rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50/70 via-white to-slate-50 relative overflow-hidden shadow-sm">
                                                    <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/10 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none" />

                                                    <div className="flex items-center gap-4">
                                                        <div className="w-14 h-14 rounded-full bg-teal-700 text-white flex items-center justify-center font-bold text-lg ring-4 ring-white shadow-sm overflow-hidden shrink-0">
                                                            {avatarPreview ? (
                                                                <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                                                            ) : (
                                                                formData.fullName.slice(0, 2).toUpperCase()
                                                            )}
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <h4 className="text-base font-bold text-slate-900 truncate">
                                                                    {formData.fullName || 'Clinician'}
                                                                </h4>
                                                                <span className="text-[10px] font-semibold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full border border-teal-200 shrink-0">
                                                                    {formData.role}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-500 mt-0.5 font-mono">
                                                                Auto-Generated Staff ID • {formData.designation}
                                                            </p>
=======
                                            <div className="space-y-3">
                                                {/* Summary Info Table */}
                                                <div className="border border-[#E5E7EB] rounded-[3px] overflow-hidden text-[12px]">
                                                    <div className="bg-[#F9FAFB] px-3 py-1.5 border-b border-[#E5E7EB] font-semibold text-[#111827] flex items-center justify-between">
                                                        <span>Staff Registry Record Summary</span>
                                                        <span className="font-mono text-[11px] text-[#2563EB]">[{formData.role}]</span>
                                                    </div>
                                                    <div className="divide-y divide-[#E5E7EB] bg-white">
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Full Name:</span>
                                                            <span className="font-semibold text-[#111827]">{formData.fullName || "N/A"}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Work Email:</span>
                                                            <span className="font-mono text-[#111827]">{formData.email || "N/A"}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Department:</span>
                                                            <span className="text-[#111827]">{formData.department || "N/A"}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Designation:</span>
                                                            <span className="text-[#111827]">{formData.designation || "N/A"}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Access Level:</span>
                                                            <span className="font-medium text-[#2563EB]">{formData.accessLevel}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Shift Schedule:</span>
                                                            <span className="text-[#111827]">{formData.shiftSchedule}</span>
>>>>>>> Stashed changes
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Verification Checkbox */}
                                                <label className="flex items-start gap-2.5 p-2.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.confirmed}
                                                        onChange={(e) => setFormData({ ...formData, confirmed: e.target.checked })}
                                                        className="mt-0.5 rounded-[3px] border-[#D1D5DB] text-[#2563EB] cursor-pointer"
                                                    />
                                                    <div className="text-[12px]">
                                                        <span className="font-medium text-[#111827] block">
                                                            I confirm this staff member&apos;s identity and clinical credentials have been verified
                                                        </span>
                                                        <span className="text-[11px] text-[#6B7280] block mt-0.5">
                                                            Complies with HIPAA hospital staff directory standards and security access policies.
                                                        </span>
                                                    </div>
                                                </label>
                                            </div>
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* 3. FIXED BOTTOM FOOTER ACTIONS */}
                        {!isSuccess && (
                            <div className="px-6 py-3.5 border-t border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between shrink-0">
                                {step > 1 ? (
                                    <button
                                        type="button"
                                        onClick={handleBack}
                                        className="h-[32px] px-3 border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-[#374151] text-[12px] font-medium rounded-[3px] flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <ArrowLeft size={14} /> Back
                                    </button>
                                ) : (
                                    <div />
                                )}

                                {step < 4 ? (
                                    <button
                                        type="button"
                                        onClick={handleNext}
                                        className="h-[32px] px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] flex items-center gap-1.5 cursor-pointer"
                                    >
                                        Next: {steps[step].label}
                                        <ArrowRight size={14} />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleFinalSubmit}
                                        disabled={!formData.confirmed || isGenerating}
                                        className="h-[32px] px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                    >
                                        {isGenerating ? "Provisioning Staff ID..." : "Register & Issue Staff ID"}
                                    </button>
                                )}
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

export default function AddMedicFormPage() {
    const [isOpen, setIsOpen] = useState(true);

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <button
                onClick={() => setIsOpen(true)}
                className="bg-teal-700 text-white px-5 py-2.5 rounded-lg font-medium shadow hover:bg-teal-800 transition-colors"
            >
                Open Add Staff Member Drawer
            </button>
            <AddMedicModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </div>
    );
}

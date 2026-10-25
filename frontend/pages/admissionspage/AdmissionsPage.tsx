'use client';

import React, { useState, useMemo, useRef, ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search, Bell, Plus, Users, ClipboardCheck, Clock, PieChart,
    ChevronDown, Filter, RefreshCw, MoreVertical, LayoutDashboard,
    Calendar, Building2, UserPlus, Bed, FileText, Pill, FlaskConical,
    CreditCard, ShieldCheck, LineChart, Settings, HelpCircle, Menu, X,
    Download, Sparkles, HeartPulse, Activity, AlertCircle, CheckCircle2,
    ArrowRight, ArrowLeft, Check, User, Phone, MapPin, Stethoscope, Shield,
    FileCheck, Award
} from 'lucide-react';
import { createAdmission, CreateAdmissionPayload, AdmissionPatient } from '../../lib/api/admissionsApi';

/* =========================================
   INITIAL ADMISSION SEED DATA MATCHING IMAGE
   ========================================= */

const INITIAL_ADMISSIONS: AdmissionPatient[] = [
    {
        id: 'PT-2026-0814',
        fullName: 'Eleanor Rigby',
        dob: '1972-03-15',
        age: 54,
        gender: 'Female',
        contactNumber: '+1 (555) 345-6789',
        emergencyContactName: 'John Rigby',
        emergencyRelationship: 'Spouse',
        emergencyContactPhone: '+1 (555) 987-6543',
        chiefComplaint: 'Severe Acute Chest Pain',
        triageLevel: 'ESI Level 2 (Emergent)',
        admittingDiagnosis: 'Coronary Artery Syndrome',
        attendingDoctor: 'Dr. Marcus Vance',
        doctorSpecialty: 'Cardiology',
        ward: 'ICU',
        bedNo: 'Bed #ICU-04',
        admissionStatus: 'Admitted',
        admissionDate: '28 Aug 2026',
        admissionTime: '09:15 AM',
        expectedDischargeDate: '02 Sep 2026',
        dischargeDetail: 'Est. 5 days',
        insuranceProvider: 'BlueCross Health',
        clearanceStatus: 'Verified'
    },
    {
        id: 'PT-2026-0922',
        fullName: 'Liam Gallagher',
        dob: '1985-07-22',
        age: 41,
        gender: 'Male',
        contactNumber: '+1 (555) 234-5678',
        emergencyContactName: 'Noel Gallagher',
        emergencyRelationship: 'Brother',
        emergencyContactPhone: '+1 (555) 876-5432',
        chiefComplaint: 'Abdominal Trauma & Fever',
        triageLevel: 'ESI Level 3 (Urgent)',
        admittingDiagnosis: 'Acute Appendicitis Observation',
        attendingDoctor: 'Dr. Priya Shah',
        doctorSpecialty: 'ICU Lead',
        ward: 'Emergency',
        bedNo: 'Bay #ER-08',
        admissionStatus: 'Pending',
        admissionDate: '28 Aug 2026',
        admissionTime: '11:40 AM',
        expectedDischargeDate: 'TBD (Triage)',
        dischargeDetail: 'Bed prep ongoing',
        insuranceProvider: 'Medicare',
        clearanceStatus: 'Pending'
    },
    {
        id: 'PT-2026-0731',
        fullName: 'Chloe Zhao',
        dob: '1997-11-04',
        age: 29,
        gender: 'Female',
        contactNumber: '+1 (555) 876-1234',
        emergencyContactName: 'David Zhao',
        emergencyRelationship: 'Father',
        emergencyContactPhone: '+1 (555) 432-1098',
        chiefComplaint: 'Persistent High Fever & Dehydration',
        triageLevel: 'ESI Level 3 (Urgent)',
        admittingDiagnosis: 'Severe Pneumonia',
        attendingDoctor: 'Dr. Rahul Sharma',
        doctorSpecialty: 'Internal Med',
        ward: 'General',
        bedNo: 'Ward-Bed #GW-212',
        admissionStatus: 'Admitted',
        admissionDate: '27 Aug 2026',
        admissionTime: '04:20 PM',
        expectedDischargeDate: '31 Aug 2026',
        dischargeDetail: 'Est. 3 days',
        insuranceProvider: 'Aetna Select',
        clearanceStatus: 'Verified'
    },
    {
        id: 'PT-2026-0510',
        fullName: 'Amara Okafor',
        dob: '1991-02-18',
        age: 35,
        gender: 'Female',
        contactNumber: '+1 (555) 654-3210',
        emergencyContactName: 'Chidi Okafor',
        emergencyRelationship: 'Spouse',
        emergencyContactPhone: '+1 (555) 321-0987',
        chiefComplaint: 'Routine Post-Partum Care',
        triageLevel: 'ESI Level 4 (Less Urgent)',
        admittingDiagnosis: 'Post-Delivery Recovery',
        attendingDoctor: 'Dr. Priya Shah',
        doctorSpecialty: 'Obstetrics',
        ward: 'Maternity',
        bedNo: 'Suite #MAT-105',
        admissionStatus: 'Discharged',
        admissionDate: '24 Aug 2026',
        admissionTime: '08:00 AM',
        expectedDischargeDate: 'Today (Discharged)',
        dischargeDetail: 'Summary logged',
        insuranceProvider: 'Cigna Health',
        clearanceStatus: 'Verified'
    },
    {
        id: 'PT-2026-0551',
        fullName: 'Julian Sterling',
        dob: '1958-09-30',
        age: 68,
        gender: 'Male',
        contactNumber: '+1 (555) 987-0123',
        emergencyContactName: 'Claire Sterling',
        emergencyRelationship: 'Daughter',
        emergencyContactPhone: '+1 (555) 012-3456',
        chiefComplaint: 'Ischemic Stroke Assessment',
        triageLevel: 'ESI Level 1 (Resuscitation)',
        admittingDiagnosis: 'Acute Cerebrovascular Event',
        attendingDoctor: 'Dr. Ananya Desai',
        doctorSpecialty: 'Neurology',
        ward: 'ICU',
        bedNo: 'Bed #ICU-08',
        admissionStatus: 'Transferred',
        admissionDate: '25 Aug 2026',
        admissionTime: '02:10 PM',
        expectedDischargeDate: '05 Sep 2026',
        dischargeDetail: 'Post-Op Monitor',
        insuranceProvider: 'Medicare Prime',
        clearanceStatus: 'Verified'
    }
];

/* =========================================
   MULTI-STEP ADMISSION MODAL COMPONENT
   ========================================= */

interface AddAdmissionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdmissionAdded?: (newAdmission: AdmissionPatient) => void;
}

export function AddAdmissionModal({ isOpen, onClose, onAdmissionAdded }: AddAdmissionModalProps) {
    const [step, setStep] = useState(1);
    const [direction, setDirection] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [createdResult, setCreatedResult] = useState<AdmissionPatient | null>(null);

    // Admission Form State
    const [formData, setFormData] = useState({
        // Demographics
        fullName: 'Eleanor Vance',
        dob: '1988-06-14',
        gender: 'Female',
        phone: '+1 (555) 456-7890',
        address: '742 Evergreen Terrace, Central District',

        // Emergency Contact
        emergencyName: 'Arthur Vance',
        emergencyRelationship: 'Spouse',
        emergencyPhone: '+1 (555) 890-1234',

        // Triage & Assessment
        bp: '128/82',
        hr: '76 bpm',
        temp: '98.6 °F',
        spo2: '98%',
        chiefComplaint: 'Shortness of breath and elevated heart rate following severe fatigue.',
        triageLevel: 'ESI Level 2 (Emergent)',
        admittingDiagnosis: 'Acute Asthmatic Bronchospasm',

        // Doctor & Dept
        attendingDoctor: 'Dr. Marcus Vance',
        doctorSpecialty: 'Cardiology',

        // Ward & Bed
        ward: 'ICU',
        roomOrBay: 'Bay #ICU-02',
        bedNo: 'Bed #ICU-04',
        expectedDischargeDate: '2026-09-02',

        // Insurance & Clearance
        insuranceProvider: 'BlueCross Health',
        policyNumber: 'BC-99042-881',
        authorizationCode: 'AUTH-2026-X81',
        confirmed: false
    });

    const steps = [
        { id: 1, label: 'Demographics', title: 'Patient Demographics & Next-of-Kin' },
        { id: 2, label: 'Triage', title: 'Clinical Assessment & Triage' },
        { id: 3, label: 'Ward & Bed', title: 'Ward, Bed & Financial Clearance' },
        { id: 4, label: 'Review', title: 'Review & Admission Authorization' }
    ];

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
        setIsSubmitting(true);

        const payload: CreateAdmissionPayload = {
            fullName: formData.fullName,
            dob: formData.dob,
            gender: formData.gender,
            contactNumber: formData.phone,
            address: formData.address,

            emergencyContactName: formData.emergencyName,
            emergencyRelationship: formData.emergencyRelationship,
            emergencyContactPhone: formData.emergencyPhone,

            vitalsBloodPressure: formData.bp,
            vitalsHeartRate: formData.hr,
            vitalsTemperature: formData.temp,
            vitalsSpO2: formData.spo2,
            chiefComplaint: formData.chiefComplaint,
            triageLevel: formData.triageLevel,
            admittingDiagnosis: formData.admittingDiagnosis,

            attendingDoctor: formData.attendingDoctor,
            doctorSpecialty: formData.doctorSpecialty,

            ward: formData.ward,
            roomOrBay: formData.roomOrBay,
            bedNo: `${formData.ward} • ${formData.bedNo}`,
            expectedDischargeDate: formData.expectedDischargeDate,

            insuranceProvider: formData.insuranceProvider,
            policyNumber: formData.policyNumber,
            authorizationCode: formData.authorizationCode,
            consentConfirmed: formData.confirmed
        };

        try {
            const result = await createAdmission(payload);
            setCreatedResult(result);
            setIsSubmitting(false);
            setIsSuccess(true);

            setTimeout(() => {
                if (onAdmissionAdded) onAdmissionAdded(result);
                handleReset();
                onClose();
            }, 2500);
        } catch (err: any) {
            console.error("Error creating admission:", err);
            setIsSubmitting(false);
            setErrorMessage(err.message || 'Failed to process patient admission.');
        }
    };

    const handleReset = () => {
        setStep(1);
        setIsSuccess(false);
        setIsSubmitting(false);
        setErrorMessage(null);
        setCreatedResult(null);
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
                                    MEDICORE HOSPITAL INFORMATION SYSTEM • PATIENT ADMISSION
                                </span>
                                <button
                                    onClick={onClose}
                                    className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[3px] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                                    aria-label="Close dialog"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            <h2 className="text-[17px] font-bold text-[#111827]">New Patient Admission</h2>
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
                                            className={`pb-2 text-[12px] font-medium whitespace-nowrap transition-colors border-b-2 cursor-pointer ${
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
                                <div className="mb-3 p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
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
                                        className="py-6 flex flex-col items-center justify-center text-center space-y-3"
                                    >
                                        <div className="w-12 h-12 rounded-full bg-[#F0FDF4] border border-[#86EFAC] text-[#16A34A] flex items-center justify-center">
                                            <CheckCircle2 size={28} />
                                        </div>
                                        <div>
                                            <h3 className="text-[16px] font-bold text-[#111827]">Patient Admission Authorized</h3>
                                            <p className="text-[12px] text-[#6B7280] mt-0.5">
                                                Patient <strong>{formData.fullName}</strong> admitted and assigned to <strong>{formData.ward}</strong>.
                                            </p>
                                        </div>

                                        {createdResult && (
                                            <div className="p-3 rounded-[3px] border border-[#E5E7EB] bg-[#F9FAFB] text-left w-full max-w-md space-y-1.5 text-[12px]">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#6B7280]">Patient MRN ID:</span>
                                                    <span className="font-mono font-bold text-[#111827]">{createdResult.id}</span>
                                                </div>
                                                <div className="flex items-center justify-between pt-1 border-t border-[#E5E7EB]">
                                                    <span className="text-[#6B7280]">Ward / Bed Allocation:</span>
                                                    <span className="font-semibold text-[#111827]">{createdResult.ward} • {createdResult.bedNo}</span>
                                                </div>
                                                <div className="flex items-center justify-between pt-1 border-t border-[#E5E7EB]">
                                                    <span className="text-[#6B7280]">Attending Physician:</span>
                                                    <span className="text-[#111827]">{createdResult.attendingDoctor}</span>
                                                </div>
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
                                        {/* STEP 1: DEMOGRAPHICS & EMERGENCY CONTACT */}
                                        {step === 1 && (
                                            <div className="space-y-3">
                                                <div className="p-2.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] text-[12px] text-[#4B5563]">
                                                    Enter legal patient demographics and primary emergency contact for hospital record registration.
                                                </div>

                                                {/* Full Name */}
                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Patient Legal Name <span className="text-[#DC2626]">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formData.fullName}
                                                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                                        placeholder="e.g. Eleanor Vance"
                                                        className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                    />
                                                </div>

                                                {/* DOB, Gender & Contact */}
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Date of Birth <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <input
                                                            type="date"
                                                            value={formData.dob}
                                                            onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Gender <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <select
                                                            value={formData.gender}
                                                            onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                                                            className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                        >
                                                            <option value="Female">Female</option>
                                                            <option value="Male">Male</option>
                                                            <option value="Other">Other</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Contact Phone <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={formData.phone}
                                                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                            placeholder="+1 (555) 000-0000"
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Address */}
                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Residential Address
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formData.address}
                                                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
<<<<<<< Updated upstream
                                                        placeholder="742 Evergreen Terrace, Central District"
                                                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 transition-all"
=======
                                                        placeholder="Residential street address..."
                                                        className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                    />
                                                </div>

                                                {/* Emergency Contact Header */}
                                                <div className="pt-2 border-t border-[#E5E7EB]">
                                                    <div className="text-[12px] font-semibold text-[#111827] mb-2">
                                                        Emergency Contact & Next-of-Kin
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                        <div>
                                                            <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                                Contact Name
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={formData.emergencyName}
                                                                onChange={(e) => setFormData({ ...formData, emergencyName: e.target.value })}
                                                                placeholder="e.g. Arthur Vance"
                                                                className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                                Relationship
                                                            </label>
                                                            <select
                                                                value={formData.emergencyRelationship}
                                                                onChange={(e) => setFormData({ ...formData, emergencyRelationship: e.target.value })}
                                                                className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                            >
                                                                <option value="Spouse">Spouse</option>
                                                                <option value="Parent">Parent</option>
                                                                <option value="Sibling">Sibling</option>
                                                                <option value="Child">Child</option>
                                                                <option value="Friend / Other">Friend / Other</option>
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                                Emergency Phone
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={formData.emergencyPhone}
                                                                onChange={(e) => setFormData({ ...formData, emergencyPhone: e.target.value })}
                                                                placeholder="+1 (555) 890-1234"
                                                                className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 2: CLINICAL TRIAGE & ASSESSMENT */}
                                        {step === 2 && (
                                            <div className="space-y-3">
                                                {/* Initial Vital Signs */}
                                                <div>
                                                    <div className="text-[12px] font-semibold text-[#111827] mb-1.5">
                                                        Initial Bedside Vital Signs
                                                    </div>

                                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                                        <div>
                                                            <label className="block text-[11px] font-medium text-[#6B7280] mb-0.5">Blood Pressure</label>
                                                            <input
                                                                type="text"
                                                                value={formData.bp}
                                                                onChange={(e) => setFormData({ ...formData, bp: e.target.value })}
<<<<<<< Updated upstream
                                                                className="w-full mt-1 bg-white border border-slate-200 px-2 py-1 rounded text-xs font-bold text-slate-900"
=======
                                                                placeholder="120/80"
                                                                className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] font-mono text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[11px] font-medium text-[#6B7280] mb-0.5">Heart Rate (bpm)</label>
                                                            <input
                                                                type="text"
                                                                value={formData.hr}
                                                                onChange={(e) => setFormData({ ...formData, hr: e.target.value })}
<<<<<<< Updated upstream
                                                                className="w-full mt-1 bg-white border border-slate-200 px-2 py-1 rounded text-xs font-bold text-slate-900"
=======
                                                                placeholder="75"
                                                                className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] font-mono text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[11px] font-medium text-[#6B7280] mb-0.5">Temp (°F / °C)</label>
                                                            <input
                                                                type="text"
                                                                value={formData.temp}
                                                                onChange={(e) => setFormData({ ...formData, temp: e.target.value })}
<<<<<<< Updated upstream
                                                                className="w-full mt-1 bg-white border border-slate-200 px-2 py-1 rounded text-xs font-bold text-slate-900"
=======
                                                                placeholder="98.6"
                                                                className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] font-mono text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[11px] font-medium text-[#6B7280] mb-0.5">SpO2 Oxygen (%)</label>
                                                            <input
                                                                type="text"
                                                                value={formData.spo2}
                                                                onChange={(e) => setFormData({ ...formData, spo2: e.target.value })}
<<<<<<< Updated upstream
                                                                className="w-full mt-1 bg-white border border-slate-200 px-2 py-1 rounded text-xs font-bold text-slate-900"
=======
                                                                placeholder="98"
                                                                className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] font-mono text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Chief Complaint */}
                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Chief Complaint & Clinical Presentation <span className="text-[#DC2626]">*</span>
                                                    </label>
                                                    <textarea
                                                        rows={2}
                                                        value={formData.chiefComplaint}
                                                        onChange={(e) => setFormData({ ...formData, chiefComplaint: e.target.value })}
                                                        placeholder="Describe primary symptoms on hospital presentation..."
                                                        className="w-full px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                    />
                                                </div>

                                                {/* Triage Level & Diagnosis */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Triage Severity (ESI Scale) <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <select
                                                            value={formData.triageLevel}
                                                            onChange={(e) => setFormData({ ...formData, triageLevel: e.target.value })}
                                                            className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                        >
                                                            <option value="ESI Level 1 (Resuscitation)">ESI Level 1 - Immediate Resuscitation</option>
                                                            <option value="ESI Level 2 (Emergent)">ESI Level 2 - Emergent / High Risk</option>
                                                            <option value="ESI Level 3 (Urgent)">ESI Level 3 - Urgent Care</option>
                                                            <option value="ESI Level 4 (Less Urgent)">ESI Level 4 - Less Urgent</option>
                                                            <option value="ESI Level 5 (Non-Urgent)">ESI Level 5 - Non-Urgent</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Admitting Diagnosis <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={formData.admittingDiagnosis}
                                                            onChange={(e) => setFormData({ ...formData, admittingDiagnosis: e.target.value })}
                                                            placeholder="Initial clinical diagnosis..."
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>
                                                </div>

<<<<<<< Updated upstream
                                                {/* Attending Physician Selection */}
                                                <div className="pt-2 border-t border-slate-200">
                                                    <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                                                        Assigned Attending Doctor <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {[
                                                            { name: 'Dr. Marcus Vance', dept: 'Cardiology' },
                                                            { name: 'Dr. Priya Shah', dept: 'ICU Lead' },
                                                            { name: 'Dr. Rahul Sharma', dept: 'Internal Med' },
                                                            { name: 'Dr. Ananya Desai', dept: 'Neurology' }
                                                        ].map((doc) => {
                                                            const isSelected = formData.attendingDoctor === doc.name;
                                                            return (
                                                                <button
                                                                    key={doc.name}
                                                                    type="button"
                                                                    onClick={() => setFormData({ ...formData, attendingDoctor: doc.name, doctorSpecialty: doc.dept })}
                                                                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                                                                        isSelected
                                                                            ? 'border-teal-600 bg-teal-50/50 shadow-xs ring-1 ring-teal-600/30'
                                                                            : 'border-slate-200 bg-white hover:border-slate-300'
                                                                    }`}
                                                                >
                                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                                                                        isSelected ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'
                                                                    }`}>
                                                                        {doc.name.slice(4, 6)}
                                                                    </div>
                                                                    <div>
                                                                        <span className="text-xs font-bold text-slate-900 block leading-tight">{doc.name}</span>
                                                                        <span className="text-[10px] text-slate-500">{doc.dept}</span>
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
=======
                                                {/* Attending Physician Selection from Database */}
                                                <div className="pt-2 border-t border-[#E5E7EB]">
                                                    <div className="flex items-center justify-between mb-1">
                                                        <label className="block text-[12px] font-semibold text-[#374151]">
                                                            Assigned Attending Doctor <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        {doctors.length > 0 && (
                                                            <span className="text-[11px] text-[#6B7280]">
                                                                {filteredDoctors.length} of {doctors.length} available
                                                            </span>
                                                        )}
                                                    </div>

                                                    {/* Doctor Search Bar */}
                                                    <div className="relative mb-2">
                                                        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none" />
                                                        <input
                                                            type="text"
                                                            value={doctorSearch}
                                                            onChange={(e) => setDoctorSearch(e.target.value)}
                                                            placeholder="Search doctor by name, specialty, or department..."
                                                            className="w-full h-[32px] pl-8 pr-7 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#111827] placeholder-[#9CA3AF] outline-none focus:border-[#2563EB]"
                                                        />
                                                        {doctorSearch && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setDoctorSearch('')}
                                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#111827] text-xs px-1 cursor-pointer"
                                                                title="Clear search"
                                                            >
                                                                ✕
                                                            </button>
                                                        )}
                                                    </div>

                                                    {/* Doctors Grid / Empty States */}
                                                    {isLoadingDoctors ? (
                                                        <div className="p-4 border border-[#E5E7EB] rounded-[3px] bg-[#F9FAFB] text-center text-[12px] text-[#6B7280]">
                                                            <RefreshCw size={14} className="animate-spin mx-auto text-[#2563EB] mb-1" />
                                                            Loading attending doctors from registry...
                                                        </div>
                                                    ) : doctors.length === 0 ? (
                                                        <div className="p-3 rounded-[3px] border border-[#FCD34D] bg-[#FFFBEB] text-center text-[12px]">
                                                            <p className="font-semibold text-[#92400E]">No doctors found in database</p>
                                                            <p className="text-[11px] text-[#B45309] mt-0.5">
                                                                Add a doctor in Staff Directory with role Doctor first.
                                                            </p>
                                                        </div>
                                                    ) : filteredDoctors.length === 0 ? (
                                                        <div className="p-3 border border-[#E5E7EB] rounded-[3px] bg-[#F9FAFB] text-center text-[12px] text-[#6B7280]">
                                                            No doctor found matching &quot;{doctorSearch}&quot;
                                                        </div>
                                                    ) : (
                                                        <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                                                            {filteredDoctors.map((doc) => {
                                                                const isSelected = formData.attendingDoctor === doc.name || (formData.attendingDoctorId && formData.attendingDoctorId === doc.id);
                                                                return (
                                                                    <button
                                                                        key={`${doc.id}-${doc.name}`}
                                                                        type="button"
                                                                        onClick={() => setFormData({
                                                                            ...formData,
                                                                            attendingDoctor: doc.name,
                                                                            attendingDoctorId: typeof doc.id === 'number' ? doc.id : null,
                                                                            doctorSpecialty: doc.specialty || doc.department || 'General'
                                                                        })}
                                                                        className={`p-2 rounded-[3px] border text-left transition-colors cursor-pointer ${
                                                                            isSelected
                                                                                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#111827]'
                                                                                : 'border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-[#374151]'
                                                                        }`}
                                                                    >
                                                                        <div className="flex items-center justify-between">
                                                                            <span className="text-[12px] font-semibold truncate">{doc.name}</span>
                                                                            {isSelected && (
                                                                                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
                                                                            )}
                                                                        </div>
                                                                        <span className="text-[10px] text-[#6B7280] block truncate mt-0.5">{doc.specialty || doc.department}</span>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
>>>>>>> Stashed changes
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 3: WARD, BED & FINANCIAL CLEARANCE */}
                                        {step === 3 && (
                                            <div className="space-y-3">
                                                <div className="p-2.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] text-[12px] text-[#4B5563]">
                                                    Select target ward, room/bay, and confirm insurance pre-authorization details.
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Ward Allocation <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <select
                                                            value={formData.ward}
                                                            onChange={(e) => setFormData({ ...formData, ward: e.target.value })}
                                                            className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                        >
                                                            <option value="ICU">Intensive Care Unit (ICU)</option>
                                                            <option value="Emergency">Emergency Care (ER)</option>
                                                            <option value="General">General Ward</option>
                                                            <option value="Maternity">Maternity & Obstetrics</option>
                                                            <option value="Pediatrics">Pediatrics</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Room / Bay Title
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={formData.roomOrBay}
                                                            onChange={(e) => setFormData({ ...formData, roomOrBay: e.target.value })}
                                                            placeholder="Bay #ICU-02"
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                            Bed Number <span className="text-[#DC2626]">*</span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={formData.bedNo}
                                                            onChange={(e) => setFormData({ ...formData, bedNo: e.target.value })}
<<<<<<< Updated upstream
                                                            placeholder="Bed #ICU-04"
                                                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 transition-all"
=======
                                                            placeholder="Bed #01"
                                                            className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                        />
                                                    </div>
                                                </div>

                                                <div>
                                                    <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                        Estimated Discharge Date
                                                    </label>
                                                    <input
                                                        type="date"
                                                        value={formData.expectedDischargeDate}
                                                        onChange={(e) => setFormData({ ...formData, expectedDischargeDate: e.target.value })}
                                                        className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
                                                    />
                                                </div>

                                                {/* Insurance Header */}
                                                <div className="pt-2 border-t border-[#E5E7EB]">
                                                    <div className="text-[12px] font-semibold text-[#111827] mb-2">
                                                        Insurance & Financial Clearance
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                        <div>
                                                            <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                                Insurance Provider
                                                            </label>
                                                            <select
                                                                value={formData.insuranceProvider}
                                                                onChange={(e) => setFormData({ ...formData, insuranceProvider: e.target.value })}
                                                                className="w-full h-[32px] px-2 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB] cursor-pointer"
                                                            >
                                                                <option value="BlueCross Health">BlueCross Health</option>
                                                                <option value="Medicare Prime">Medicare Prime</option>
                                                                <option value="Aetna Select">Aetna Select</option>
                                                                <option value="Cigna Health">Cigna Health</option>
                                                                <option value="Self-Pay Deposit">Self-Pay / Private Deposit</option>
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                                Policy / Member ID
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={formData.policyNumber}
                                                                onChange={(e) => setFormData({ ...formData, policyNumber: e.target.value })}
<<<<<<< Updated upstream
                                                                placeholder="BC-99042-881"
                                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 transition-all"
=======
                                                                placeholder="Policy / Member ID"
                                                                className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[12px] font-semibold text-[#374151] mb-1">
                                                                Pre-Auth Code
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={formData.authorizationCode}
                                                                onChange={(e) => setFormData({ ...formData, authorizationCode: e.target.value })}
<<<<<<< Updated upstream
                                                                placeholder="AUTH-2026-X81"
                                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 transition-all"
=======
                                                                placeholder="Pre-auth code"
                                                                className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] text-[#111827] outline-none focus:border-[#2563EB]"
>>>>>>> Stashed changes
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 4: REVIEW & CONSENT */}
                                        {step === 4 && (
<<<<<<< Updated upstream
                                            <div className="space-y-5">
                                                {/* Patient Admission Digital Badge Preview Card */}
                                                <div className="p-4 rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50/70 via-white to-slate-50 relative overflow-hidden shadow-sm">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-14 h-14 rounded-full bg-teal-700 text-white flex items-center justify-center font-bold text-lg ring-4 ring-white shadow-sm shrink-0">
                                                            {formData.fullName.slice(0, 2).toUpperCase()}
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <h4 className="text-base font-bold text-slate-900 truncate">
                                                                    {formData.fullName || 'Patient'}
                                                                </h4>
                                                                <span className="text-[10px] font-semibold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full border border-teal-200 shrink-0">
                                                                    {formData.ward}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-500 mt-0.5 font-mono">
                                                                Auto-MRN • {formData.bedNo} • {formData.attendingDoctor}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

=======
                                            <div className="space-y-3">
>>>>>>> Stashed changes
                                                {/* Summary Grid */}
                                                <div className="border border-[#E5E7EB] rounded-[3px] overflow-hidden text-[12px]">
                                                    <div className="bg-[#F9FAFB] px-3 py-1.5 border-b border-[#E5E7EB] font-semibold text-[#111827] flex items-center justify-between">
                                                        <span>Admission Record Summary</span>
                                                        <span className="font-mono text-[11px] text-[#2563EB]">[{formData.ward}]</span>
                                                    </div>
                                                    <div className="divide-y divide-[#E5E7EB] bg-white">
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Patient Legal Name:</span>
                                                            <span className="font-semibold text-[#111827]">{formData.fullName || "N/A"}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">DOB & Gender:</span>
                                                            <span className="text-[#111827]">{formData.dob || "N/A"} • {formData.gender}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Chief Complaint:</span>
                                                            <span className="text-[#111827] text-right max-w-[260px] truncate">{formData.chiefComplaint || "N/A"}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Triage Severity:</span>
                                                            <span className="font-semibold text-[#2563EB]">{formData.triageLevel}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Attending Physician:</span>
                                                            <span className="text-[#111827]">{formData.attendingDoctor || "Unassigned"} ({formData.doctorSpecialty})</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Ward & Bed:</span>
                                                            <span className="font-semibold text-[#111827]">{formData.ward} • {formData.bedNo || "Unassigned"}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Insurance Provider:</span>
                                                            <span className="text-[#111827]">{formData.insuranceProvider}</span>
                                                        </div>
                                                        <div className="px-3 py-1.5 flex justify-between">
                                                            <span className="text-[#6B7280]">Emergency Contact:</span>
                                                            <span className="text-[#111827]">{formData.emergencyName || "N/A"} ({formData.emergencyRelationship})</span>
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
                                                            I confirm patient identity, clinical assessment, and signed admission consent forms
                                                        </span>
                                                        <span className="text-[11px] text-[#6B7280] block mt-0.5">
                                                            Complies with HIPAA hospital admission standards and bed allocation protocols.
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
                                        disabled={!formData.confirmed || isSubmitting}
                                        className="h-[32px] px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium rounded-[3px] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                    >
                                        {isSubmitting ? "Authorizing Admission..." : "Process Patient Admission"}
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

/* =========================================
   MAIN ADMISSIONS DASHBOARD PAGE COMPONENT
   ========================================= */

export default function AdmissionsPage() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [admissionsList, setAdmissionsList] = useState<AdmissionPatient[]>(INITIAL_ADMISSIONS);

    // Filter States
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedWard, setSelectedWard] = useState('All Wards');
    const [selectedStatus, setSelectedStatus] = useState('All Statuses');
    const [selectedDoctor, setSelectedDoctor] = useState('Attending Doctor');
    const [activePage, setActivePage] = useState(1);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleAdmissionAdded = (newAdmission: AdmissionPatient) => {
        setAdmissionsList(prev => [newAdmission, ...prev]);
        showToast(`Patient "${newAdmission.fullName}" admitted successfully!`);
    };

    // Filter Logic matching image
    const filteredAdmissions = useMemo(() => {
        return admissionsList.filter(item => {
            const matchesSearch =
                item.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.ward.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.bedNo.toLowerCase().includes(searchQuery.toLowerCase());

            const matchesWard =
                selectedWard === 'All Wards' ||
                item.ward.toLowerCase().includes(selectedWard.toLowerCase());

            const matchesStatus =
                selectedStatus === 'All Statuses' ||
                item.admissionStatus.toLowerCase() === selectedStatus.toLowerCase();

            const matchesDoctor =
                selectedDoctor === 'Attending Doctor' ||
                item.attendingDoctor.toLowerCase().includes(selectedDoctor.toLowerCase());

            return matchesSearch && matchesWard && matchesStatus && matchesDoctor;
        });
    }, [admissionsList, searchQuery, selectedWard, selectedStatus, selectedDoctor]);

    const handleResetFilters = () => {
        setSearchQuery('');
        setSelectedWard('All Wards');
        setSelectedStatus('All Statuses');
        setSelectedDoctor('Attending Doctor');
        showToast('Filters reset to default');
    };

    const handleExport = () => {
        const json = JSON.stringify(admissionsList, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `medicore-admissions-directory-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        showToast('Admissions directory exported successfully');
    };

    const totalAdmittedCount = admissionsList.filter(a => a.admissionStatus === 'Admitted').length + 124;

    // Real Data Visualization 1: Ward Capacity & Occupancy Breakdown
    const wardStats = useMemo(() => {
        const map: Record<string, number> = {};
        admissionsList.forEach((a) => {
            const w = a.ward || 'General';
            map[w] = (map[w] || 0) + 1;
        });
        const total = admissionsList.length || 1;
        return Object.entries(map)
            .map(([ward, count]) => ({
                ward,
                count,
                pct: ((count / total) * 100).toFixed(1),
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
    }, [admissionsList]);

    // Real Data Visualization 2: Clinical Triage Acuity Breakdown
    const triageStats = useMemo(() => {
        const map: Record<string, number> = {};
        admissionsList.forEach((a) => {
            const t = a.triageLevel || 'ESI Level 3';
            map[t] = (map[t] || 0) + 1;
        });
        const total = admissionsList.length || 1;
        return Object.entries(map)
            .map(([triage, count]) => ({
                triage,
                count,
                pct: ((count / total) * 100).toFixed(1),
            }))
            .sort((a, b) => b.count - a.count);
    }, [admissionsList]);

    return (
<<<<<<< Updated upstream
        <div className="flex h-screen bg-slate-50 font-sans overflow-hidden text-slate-900">
=======
        <div className="space-y-3 font-sans text-[13px] text-[#111827]">
>>>>>>> Stashed changes
            {/* TOAST NOTIFICATION */}
            {toastMessage && (
                <div className="fixed top-12 right-4 z-50 p-2.5 bg-[#111827] text-white rounded-[3px] text-[12px] shadow-none flex items-center gap-2">
                    <span>{toastMessage}</span>
                </div>
            )}

<<<<<<< Updated upstream
            {/* MOBILE OVERLAY */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/60 z-40 md:hidden transition-opacity backdrop-blur-xs"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* SIDEBAR */}
            <aside className={`
                fixed inset-y-0 left-0 z-50 w-64 bg-[#0f172a] text-slate-300 h-full overflow-y-auto flex flex-col
                transition-transform duration-300 ease-in-out md:relative md:translate-x-0
                ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            `}>
                <div className="p-4 border-b border-slate-800 flex items-center justify-between text-white">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center font-bold text-white shadow-sm">
                            <span className="text-lg leading-none">+</span>
                        </div>
                        <div>
                            <h1 className="text-sm font-semibold tracking-wide text-white">MediCore HMS</h1>
                            <p className="text-[11px] text-slate-400">Hospital Management System</p>
                        </div>
                    </div>
                    <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-slate-400 hover:text-white p-1">
                        <X size={18} />
                    </button>
                </div>

                <div className="px-4 pt-4 pb-2 text-[10px] font-bold text-slate-400 tracking-wider">
                    CITY CENTRAL BRANCH
                </div>

                <nav className="flex-1 px-3 space-y-5 pb-4">
                    <div>
                        <div className="px-3 mb-1.5 text-[10px] font-bold text-slate-400 tracking-wider">OVERVIEW</div>
                        <NavItem href="/dashboard" icon={<LayoutDashboard size={17} />} label="Dashboard" />
                    </div>

                    <div>
                        <div className="px-3 mb-1.5 text-[10px] font-bold text-slate-400 tracking-wider">OPERATIONS</div>
                        <NavItem href="#" icon={<Users size={17} />} label="Patients" />
                        <NavItem href="#" icon={<Calendar size={17} />} label="Appointments" />
                        <NavItem href="/dashboard" icon={<UserPlus size={17} />} label="Doctors / Staff" />
                        <NavItem href="#" icon={<Building2 size={17} />} label="Departments" />
                        <NavItem href="/admissions" icon={<Bed size={17} />} label="Admissions" active />
                        <NavItem href="#" icon={<Bed size={17} />} label="Bed Management" />
                    </div>

                    <div>
                        <div className="px-3 mb-1.5 text-[10px] font-bold text-slate-400 tracking-wider">CLINICAL</div>
                        <NavItem href="#" icon={<FileText size={17} />} label="Medical Records" />
                        <NavItem href="#" icon={<Pill size={17} />} label="Pharmacy" />
                        <NavItem href="#" icon={<FlaskConical size={17} />} label="Laboratory" />
                    </div>

                    <div>
                        <div className="px-3 mb-1.5 text-[10px] font-bold text-slate-400 tracking-wider">FINANCE & INSIGHTS</div>
                        <NavItem href="#" icon={<CreditCard size={17} />} label="Billing" />
                        <NavItem href="#" icon={<ShieldCheck size={17} />} label="Insurance" />
                        <NavItem href="#" icon={<LineChart size={17} />} label="Analytics" />
                    </div>
                </nav>

                <div className="p-3 mt-auto border-t border-slate-800 space-y-1 bg-[#0f172a]">
                    <NavItem href="#" icon={<Settings size={17} />} label="Settings" />
                    <NavItem href="#" icon={<HelpCircle size={17} />} label="Help & Support" />
                    <div className="mt-3 flex items-center gap-3 px-3 py-2.5 bg-slate-800/80 rounded-xl text-white border border-slate-700/50">
                        <div className="w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center text-xs font-semibold text-white">
                            EV
                        </div>
                        <div className="text-xs min-w-0">
                            <p className="font-semibold truncate">Dr. Eleanor Vance</p>
                            <p className="text-[11px] text-slate-400">Super Admin</p>
                        </div>
                    </div>
                </div>
            </aside>

            {/* MAIN CONTENT AREA */}
            <main className={`flex-1 flex flex-col min-w-0 overflow-hidden transition-all duration-300 ${isAddModalOpen ? 'opacity-95' : 'opacity-100'}`}>
                {/* TOP HEADER */}
                <header className="h-16 bg-white border-b border-slate-200/80 flex items-center justify-between px-4 lg:px-8 shrink-0 z-10">
                    <div className="flex items-center gap-4 flex-1">
                        <button onClick={() => setIsSidebarOpen(true)} className="md:hidden text-slate-500 hover:text-slate-800 p-1">
                            <Menu size={22} />
                        </button>
                        <div className="relative w-full max-w-md hidden sm:block">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by patient name, patient ID, ward..."
                                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 transition-all"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-700 border border-slate-200 py-1.5 px-3 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                            <Building2 size={14} className="text-teal-600" />
                            <span>City Central Branch</span>
                            <ChevronDown size={12} className="text-slate-400 ml-0.5" />
                        </div>

                        <button className="relative text-slate-500 hover:text-slate-700 p-2 rounded-lg hover:bg-slate-50 transition-colors">
                            <Bell size={18} />
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
                        </button>

                        <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-semibold cursor-pointer ring-2 ring-slate-100">
                            EV
                        </div>
                    </div>
                </header>

                {/* SCROLLABLE PAGE BODY */}
                <div className="flex-1 overflow-y-auto p-4 lg:p-8 space-y-6">
                    {/* Page Title & Actions */}
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                <span>OPERATIONS</span>
                                <span>&gt;</span>
                                <span className="text-teal-700">PATIENT ADMISSIONS</span>
                            </div>
                            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Patient Admissions</h2>
                            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                                Manage inpatient admissions, clinical triage levels, ward and bed allocation, attending doctor links, and discharge tracking.
                            </p>
=======
            {/* Page Title & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
                <div>
                    <h2 className="text-[15px] font-bold text-[#111827] uppercase tracking-wide">
                        Patient Admissions & Bed Allocation Roster
                    </h2>
                    <p className="text-[12px] text-[#6B7280]">
                        Administrative intake register, clinical triage status, and attending physician assignments
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={loadData}
                        disabled={isLoadingAdmissions}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw size={13} className={isLoadingAdmissions ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                    <button
                        onClick={handleExport}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
                    >
                        <Download size={13} /> Export JSON
                    </button>
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[3px] text-[12px] font-medium cursor-pointer"
                    >
                        <Plus size={14} /> New Admission
                    </button>
                </div>
            </div>

            {/* Top KPI Stat Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Active Inpatients</span>
                    <span className="font-mono text-[18px] font-bold text-[#111827]">{admittedCount}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Pending Bed Prep</span>
                    <span className={`font-mono text-[18px] font-bold ${pendingCount > 0 ? 'text-[#D97706]' : 'text-[#111827]'}`}>{pendingCount}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">ICU Occupancy</span>
                    <span className={`font-mono text-[18px] font-bold ${icuCount > 0 ? 'text-[#DC2626]' : 'text-[#111827]'}`}>{icuCount}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Discharged</span>
                    <span className="font-mono text-[18px] font-bold text-[#059669]">{dischargedCount}</span>
                </div>
            </div>

            {/* REAL-DATA VISUALIZATIONS: Ward Capacity & Triage Acuity Meters */}
            {admissionsList.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    {/* Ward Capacity Meter */}
                    <div className="p-3.5 bg-white border border-[#D1D5DB] rounded-[3px] space-y-2.5">
                        <div className="border-b border-[#E5E7EB] pb-2 flex items-center justify-between">
                            <span className="font-bold text-[13px] text-[#111827]">
                                Ward & Unit Bed Allocation (Real Distribution)
                            </span>
                            <span className="font-mono text-[11px] text-[#6B7280]">
                                {wardStats.length} hospital units
                            </span>
>>>>>>> Stashed changes
                        </div>
                        <div className="space-y-2">
                            {wardStats.map((item, idx) => {
                                const isIcu = item.ward.toLowerCase().includes('icu');
                                const colors = ['bg-[#2563EB]', 'bg-[#059669]', 'bg-[#7C3AED]', 'bg-[#D97706]', 'bg-[#4B5563]'];
                                const color = isIcu ? 'bg-[#DC2626]' : colors[idx % colors.length];

                                return (
                                    <div key={item.ward} className="space-y-1">
                                        <div className="flex justify-between items-center text-[12px]">
                                            <span className="font-medium text-[#111827]">{item.ward}</span>
                                            <span className="font-mono text-[#4B5563]">
                                                <strong>{item.count}</strong> patients ({item.pct}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-1.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[1px] overflow-hidden">
                                            <div className={`h-full ${color}`} style={{ width: `${item.pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

<<<<<<< Updated upstream
                    {/* Top KPI Stat Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard
                            title="TOTAL ADMITTED"
                            value={totalAdmittedCount.toString()}
                            trend="+8 admitted today"
                            trendStatus="good"
                            icon={<Bed size={18} className="text-teal-700" />}
                        />
                        <StatCard
                            title="PENDING BED PREP"
                            value="14"
                            trend="Awaiting ward clearance"
                            trendStatus="warning"
                            icon={<Clock size={18} className="text-amber-600" />}
                        />
                        <StatCard
                            title="ICU OCCUPANCY"
                            value="88%"
                            trend="14 / 16 beds occupied"
                            trendStatus="warning"
                            icon={<HeartPulse size={18} className="text-rose-600" />}
                        />
                        <StatCard
                            title="DISCHARGED TODAY"
                            value="12"
                            trend="4 pending final summary"
                            trendStatus="good"
                            icon={<CheckCircle2 size={18} className="text-teal-700" />}
                        />
                    </div>

                    {/* Filter & Search Bar matching image.png */}
                    <div className="bg-white p-3 rounded-t-xl border border-slate-200 border-b-0 flex flex-wrap gap-2.5 items-center justify-between">
                        <div className="relative w-full md:w-80">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by patient name, patient ID, ward..."
                                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                            />
=======
                    {/* Triage Acuity Meter */}
                    <div className="p-3.5 bg-white border border-[#D1D5DB] rounded-[3px] space-y-2.5">
                        <div className="border-b border-[#E5E7EB] pb-2 flex items-center justify-between">
                            <span className="font-bold text-[13px] text-[#111827]">
                                Clinical Triage Acuity Spread (Emergency Severity Index)
                            </span>
                            <span className="font-mono text-[11px] text-[#6B7280]">
                                {triageStats.length} triage tiers
                            </span>
>>>>>>> Stashed changes
                        </div>
                        <div className="space-y-2">
                            {triageStats.map((item) => {
                                const isEmergent = item.triage.includes('1') || item.triage.includes('2') || item.triage.toLowerCase().includes('emergent') || item.triage.toLowerCase().includes('resuscitation');
                                const color = isEmergent ? 'bg-[#DC2626]' : 'bg-[#2563EB]';

<<<<<<< Updated upstream
                        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                            {/* All Wards Dropdown */}
                            <div className="relative">
                                <select
                                    value={selectedWard}
                                    onChange={(e) => setSelectedWard(e.target.value)}
                                    className="appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 pr-8 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer focus:outline-none"
                                >
                                    <option value="All Wards">All Wards</option>
                                    <option value="ICU">ICU</option>
                                    <option value="Emergency">Emergency</option>
                                    <option value="General">General Ward</option>
                                    <option value="Maternity">Maternity</option>
                                </select>
                                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            </div>

                            {/* All Statuses Dropdown */}
                            <div className="relative">
                                <select
                                    value={selectedStatus}
                                    onChange={(e) => setSelectedStatus(e.target.value)}
                                    className="appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 pr-8 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer focus:outline-none"
                                >
                                    <option value="All Statuses">All Statuses</option>
                                    <option value="Admitted">Admitted</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Discharged">Discharged</option>
                                    <option value="Transferred">Transferred</option>
                                </select>
                                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            </div>

                            {/* Attending Doctor Dropdown */}
                            <div className="relative">
                                <select
                                    value={selectedDoctor}
                                    onChange={(e) => setSelectedDoctor(e.target.value)}
                                    className="appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 pr-8 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer focus:outline-none"
                                >
                                    <option value="Attending Doctor">Attending Doctor</option>
                                    <option value="Dr. Marcus Vance">Dr. Marcus Vance</option>
                                    <option value="Dr. Priya Shah">Dr. Priya Shah</option>
                                    <option value="Dr. Rahul Sharma">Dr. Rahul Sharma</option>
                                    <option value="Dr. Ananya Desai">Dr. Ananya Desai</option>
                                </select>
                                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            </div>

                            <button
                                onClick={handleResetFilters}
                                title="Reset filters"
                                className="p-1.5 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                            >
                                <RefreshCw size={14} />
                            </button>

                            <button
                                title="Filter options"
                                className="p-1.5 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                            >
                                <Filter size={14} />
                            </button>
=======
                                return (
                                    <div key={item.triage} className="space-y-1">
                                        <div className="flex justify-between items-center text-[12px]">
                                            <span className="font-mono font-medium text-[#111827] truncate max-w-[200px]">
                                                {item.triage}
                                            </span>
                                            <span className="font-mono text-[#4B5563]">
                                                <strong>{item.count}</strong> ({item.pct}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-1.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[1px] overflow-hidden">
                                            <div className={`h-full ${color}`} style={{ width: `${item.pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
>>>>>>> Stashed changes
                        </div>
                    </div>
                </div>
            )}

            {/* Filter & Search Toolbar */}
            <div className="p-2.5 bg-white border border-[#D1D5DB] rounded-[3px] flex flex-wrap gap-2 items-center justify-between text-[12px]">
                <div className="relative w-full md:w-72">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" size={14} />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search name, MRN, ward, bed..."
                        className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    <select
                        value={selectedWard}
                        onChange={(e) => setSelectedWard(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                    >
                        <option value="All Wards">All Wards</option>
                        <option value="ICU">ICU</option>
                        <option value="Emergency">Emergency</option>
                        <option value="General">General Ward</option>
                        <option value="Maternity">Maternity</option>
                    </select>

                    <select
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                    >
                        <option value="All Statuses">All Statuses</option>
                        <option value="Admitted">Admitted</option>
                        <option value="Pending">Pending</option>
                        <option value="Discharged">Discharged</option>
                        <option value="Transferred">Transferred</option>
                    </select>

                    <select
                        value={selectedDoctor}
                        onChange={(e) => setSelectedDoctor(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer max-w-[180px]"
                    >
                        <option value="Attending Doctor">Attending Doctor</option>
                        {pageDoctors.map((doc) => (
                            <option key={`${doc.id}-${doc.name}`} value={doc.name}>{doc.name}</option>
                        ))}
                    </select>

                    {(selectedWard !== 'All Wards' || selectedStatus !== 'All Statuses' || selectedDoctor !== 'Attending Doctor' || searchQuery) && (
                        <button
                            onClick={handleResetFilters}
                            className="text-[#2563EB] hover:underline cursor-pointer"
                        >
                            Reset filters
                        </button>
                    )}
                </div>

                <div className="text-[#6B7280]">
                    Showing <span className="font-mono font-semibold text-[#111827]">{filteredAdmissions.length}</span> active intake records
                </div>
            </div>

            {/* Admissions Roster Table */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[12px]">
                        <thead>
                            <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                                <th className="px-3 py-2 w-[220px]">Patient & MRN</th>
                                <th className="px-3 py-2 w-[180px]">Attending Physician</th>
                                <th className="px-3 py-2 w-[160px]">Ward / Bed No.</th>
                                <th className="px-3 py-2 w-[100px]">Status</th>
                                <th className="px-3 py-2 w-[150px]">Admission Time</th>
                                <th className="px-3 py-2 w-[140px]">Est. Discharge</th>
                                <th className="px-3 py-2 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                            {isLoadingAdmissions ? (
                                <tr>
                                    <td colSpan={7} className="px-3 py-8 text-center text-[#6B7280]">
                                        <RefreshCw size={16} className="animate-spin inline-block mr-2 text-[#2563EB]" />
                                        Loading patient admissions from database...
                                    </td>
                                </tr>
<<<<<<< Updated upstream
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {filteredAdmissions.length > 0 ? (
                                    filteredAdmissions.map((patient, idx) => (
                                        <AdmissionTableRow
                                            key={patient.id + '-' + idx}
                                            patient={patient}
                                        />
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={7} className="p-8 text-center text-slate-400 text-xs">
                                            No patient admissions match the selected filters.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>

                        {/* Pagination Footer */}
                        <div className="p-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                            <div>Showing 1-{filteredAdmissions.length} of {filteredAdmissions.length + 120} admissions</div>
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => setActivePage(p => Math.max(1, p - 1))}
                                    className="px-2.5 py-1 hover:bg-slate-100 rounded text-xs font-medium cursor-pointer"
                                >
                                    &lt; Previous
                                </button>
                                {[1, 2, 3].map(page => (
                                    <button
                                        key={page}
                                        onClick={() => setActivePage(page)}
                                        className={`w-7 h-7 flex items-center justify-center rounded-md font-semibold text-xs cursor-pointer ${
                                            activePage === page ? 'bg-[#111827] text-white' : 'hover:bg-slate-100 text-slate-700'
                                        }`}
                                    >
                                        {page}
                                    </button>
                                ))}
                                <span className="px-1 text-slate-400">...</span>
                                <button
                                    onClick={() => setActivePage(p => p + 1)}
                                    className="px-2.5 py-1 hover:bg-slate-100 rounded text-xs font-medium cursor-pointer"
                                >
                                    Next &gt;
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
=======
                            ) : filteredAdmissions.length > 0 ? (
                                filteredAdmissions.map((patient, idx) => (
                                    <AdmissionTableRow
                                        key={patient.id + '-' + idx}
                                        patient={patient}
                                    />
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="px-3 py-8 text-center text-[#6B7280]">
                                        No patient admissions match the selected filter criteria.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
>>>>>>> Stashed changes

            {/* MULTI-STEP NEW ADMISSION MODAL */}
            <AddAdmissionModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onAdmissionAdded={handleAdmissionAdded}
            />
        </div>
    );
}

<<<<<<< Updated upstream
/* =========================================
   HELPER COMPONENTS MATCHING DESIGN
   ========================================= */

function NavItem({ href, icon, label, active = false }: { href: string; icon: React.ReactNode; label: string; active?: boolean }) {
    return (
        <a
            href={href}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg mb-0.5 transition-colors ${
                active
                    ? 'bg-slate-800 text-white font-medium shadow-2xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
            }`}
        >
            {icon}
            <span className="text-xs">{label}</span>
        </a>
    );
}

function StatCard({ title, value, trend, icon, trendStatus = 'good' }: any) {
    return (
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <div className="flex justify-between items-start mb-2">
                <h3 className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">{title}</h3>
                <div className="p-1.5 bg-teal-50/70 rounded-lg">{icon}</div>
            </div>
            <div>
                <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
                <div className="flex items-center gap-1.5 mt-1">
                    {trendStatus === 'good' && <div className="w-1.5 h-1.5 rounded-full bg-teal-500"></div>}
                    {trendStatus === 'warning' && <div className="w-1.5 h-1.5 rounded-full bg-amber-500"></div>}
                    <p className="text-[11px] text-slate-500">{trend}</p>
                </div>
            </div>
        </div>
    );
}

=======
>>>>>>> Stashed changes
function AdmissionTableRow({ patient }: { patient: AdmissionPatient }) {
    const isAdmitted = patient.admissionStatus === 'Admitted';
    const isPending = patient.admissionStatus === 'Pending';
    const isDischarged = patient.admissionStatus === 'Discharged';

    return (
        <tr className="hover:bg-[#F9FAFB] transition-colors">
            {/* PATIENT COLUMN */}
            <td className="px-3 py-2">
                <div className="font-semibold text-[#111827]">{patient.fullName}</div>
                <div className="font-mono text-[11px] text-[#6B7280]">
                    {patient.id} • {patient.age}y • {patient.gender}
                </div>
            </td>

            {/* ATTENDING DOCTOR */}
            <td className="px-3 py-2">
                <div className="font-medium text-[#111827]">{patient.attendingDoctor}</div>
                <div className="text-[11px] text-[#6B7280]">{patient.doctorSpecialty}</div>
            </td>

            {/* WARD / BED NO. */}
            <td className="px-3 py-2 font-mono text-[12px] text-[#374151]">
                <strong>{patient.ward}</strong> — {patient.bedNo}
            </td>

            {/* ADMISSION STATUS */}
            <td className="px-3 py-2">
                <span
                    className={`font-mono text-[11px] font-bold ${
                        isAdmitted
                            ? 'text-[#059669]'
                            : isPending
                            ? 'text-[#D97706]'
                            : isDischarged
                            ? 'text-[#6B7280]'
                            : 'text-[#2563EB]'
                    }`}
                >
                    [{patient.admissionStatus.toUpperCase()}]
                </span>
            </td>

            {/* ADMISSION DATE */}
            <td className="px-3 py-2 font-mono text-[#4B5563]">
                {patient.admissionDate} {patient.admissionTime}
            </td>

            {/* EXPECTED DISCHARGE */}
            <td className="px-3 py-2 font-mono text-[#6B7280]">
                {patient.expectedDischargeDate}
            </td>

            {/* ACTIONS */}
            <td className="px-3 py-2 text-right">
                <span className="text-[#2563EB] hover:underline cursor-pointer font-medium text-[12px]">
                    View Intake
                </span>
            </td>
        </tr>
    );
}

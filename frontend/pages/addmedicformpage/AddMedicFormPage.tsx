'use client';

import React, { useState, useRef, ChangeEvent } from 'react';
import { Camera, CheckCircle2, AlertCircle } from 'lucide-react';
import { createStaff, CreateStaffPayload } from '../../lib/api/staffApi';
import { ehrTokens } from '../../lib/ehrTokens';

export interface StaffMember {
    name: string;
    email: string;
    id: string;
    dbId?: number | string;
    role: string;
    roleColor?: string;
    dept: string;
    subDept: string;
    status: string;
    statusColor?: string;
    statusDot?: string;
    date: string;
    initials: string;
    avatarUrl?: string;
    createdById?: number;
    createdByName?: string;
    createdByEmail?: string;
}

interface AddMedicModalProps {
    isOpen: boolean;
    onClose: () => void;
    onStaffAdded?: (newStaff: StaffMember) => void;
}

export function AddMedicModal({ isOpen, onClose, onStaffAdded }: AddMedicModalProps) {
    const [step, setStep] = useState(1);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [createdStaffResult, setCreatedStaffResult] = useState<any | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        phone: '',
        dob: '',
        role: 'Doctor',
        department: 'General Medicine',
        designation: '',
        reportingTo: '',
        accessLevel: 'Elevated Access',
        loginMethod: 'Badge / QR Login',
        shiftSchedule: 'Full-Time (Day Shift)',
        confirmed: false
    });

    const steps = [
        { id: 1, label: '[1] Basic Info', title: 'Basic Information' },
        { id: 2, label: '[2] Role & Dept', title: 'Role & Department' },
        { id: 3, label: '[3] Access', title: 'Access & Security' },
        { id: 4, label: '[4] Review', title: 'Review & Verification' }
    ];

    if (!isOpen) return null;

    const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = URL.createObjectURL(file);
            setAvatarPreview(url);
        }
    };

    const handleNext = () => {
        if (step === 1) {
            if (!formData.fullName.trim() || !formData.email.trim()) {
                setErrorMessage('Please provide both full legal name and hospital email.');
                return;
            }
        }
        if (step < 4) {
            setStep(s => s + 1);
            setErrorMessage(null);
        }
    };

    const handleBack = () => {
        if (step > 1) {
            setStep(s => s - 1);
            setErrorMessage(null);
        }
    };

    const handleFinalSubmit = async () => {
        setErrorMessage(null);
        setIsGenerating(true);

        const roleMap: Record<string, string> = {
            'Doctor': 'DOCTOR',
            'Nurse': 'NURSE',
            'Pathologist': 'PATHOLOGIST',
            'Lab Technician': 'LAB_TECHNICIAN',
            'Pharmacist': 'PHARMACIST',
            'Insurance Coordinator': 'INSURANCE_COORDINATOR',
            'Administrative': 'ADMINISTRATIVE'
        };

        const payload: CreateStaffPayload = {
            fullName: formData.fullName.trim(),
            email: formData.email.trim(),
            role: roleMap[formData.role] || 'DOCTOR',
            department: formData.department.trim() || 'General Medicine',
            contactNumber: formData.phone.trim() || undefined,
            dateOfBirth: formData.dob || undefined,
            designation: formData.designation.trim() || formData.role || 'Staff',
            photoUrl: avatarPreview || undefined
        };

        try {
            const result = await createStaff(payload);
            setCreatedStaffResult(result);
            setIsSuccess(true);

            if (onStaffAdded) {
                const parts = formData.fullName.trim().split(' ');
                const initials = parts.length >= 2
                    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
                    : formData.fullName.slice(0, 2).toUpperCase();

                onStaffAdded({
                    name: result.name || formData.fullName,
                    email: result.email || formData.email,
                    id: result.staffId || 'STAFF-NEW',
                    dbId: result.id,
                    role: formData.role,
                    dept: result.department || formData.department,
                    subDept: formData.designation || 'Active Clinician',
                    status: 'Active',
                    date: new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
                    initials,
                    avatarUrl: avatarPreview || undefined
                });
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to register staff member in identity registry';
            setErrorMessage(msg);
        } finally {
            setIsGenerating(false);
        }
    };

    const handleClose = () => {
        setStep(1);
        setIsSuccess(false);
        setErrorMessage(null);
        setCreatedStaffResult(null);
        setFormData({
            fullName: '',
            email: '',
            phone: '',
            dob: '',
            role: 'Doctor',
            department: 'General Medicine',
            designation: '',
            reportingTo: '',
            accessLevel: 'Elevated Access',
            loginMethod: 'Badge / QR Login',
            shiftSchedule: 'Full-Time (Day Shift)',
            confirmed: false
        });
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40">
            {/* Centered Rectangular Dialog (No side drawer, 1px border, 3px radius, slight bigger width) */}
            <div
                className="bg-white border border-[#D1D5DB] rounded-[3px] w-full max-w-3xl overflow-hidden shadow-none flex flex-col max-h-[90vh]"
                style={{ fontFamily: ehrTokens.typography.fontSans, fontSize: ehrTokens.typography.fontSizeBody }}
            >
                {/* 1. Slim Header Bar */}
                <div className="px-5 py-3 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                        MEDICORE HOSPITAL INFORMATION SYSTEM * STAFF REGISTRY
                    </span>
                    <button
                        onClick={handleClose}
                        className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
                        aria-label="Close dialog"
                    >
                        ✕
                    </button>
                </div>

                {/* 2. Title & Stepper Header */}
                <div className="px-6 pt-4 pb-3 border-b border-[#E5E7EB]">
                    <h2 className="text-[18px] font-semibold text-slate-900 tracking-tight">Add Staff Member</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Step {step} of 4 — {steps[step - 1].title}
                    </p>

                    <div className="flex items-center gap-4 mt-3 text-xs">
                        {steps.map((s) => {
                            const isActive = step === s.id;
                            const isDone = step > s.id;
                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => s.id < step && setStep(s.id)}
                                    disabled={s.id > step}
                                    className={`cursor-pointer ${
                                        isActive
                                            ? 'text-[#1D4ED8] font-bold underline'
                                            : isDone
                                            ? 'text-slate-700 hover:underline'
                                            : 'text-slate-400 cursor-not-allowed'
                                    }`}
                                >
                                    {s.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* 3. Form Body Content */}
                <div className="p-6 overflow-y-auto space-y-4 flex-1">
                    {errorMessage && (
                        <div className="p-3 bg-red-50 border border-red-200 text-[#DC2626] text-xs flex items-center gap-2">
                            <AlertCircle size={14} className="shrink-0" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    {isSuccess ? (
                        <div className="p-5 bg-white border border-[#D1D5DB] rounded-[3px] text-center space-y-3">
                            <CheckCircle2 size={32} className="text-[#1D4ED8] mx-auto" />
                            <h3 className="text-base font-semibold text-slate-900">
                                Staff Credential Registered Successfully
                            </h3>
                            <p className="text-xs text-slate-600 max-w-md mx-auto">
                                Clinician {createdStaffResult?.name || formData.fullName} has been granted access. Staff ID: <strong className="font-mono text-slate-900">{createdStaffResult?.staffId || 'STAFF-ID'}</strong>.
                            </p>
                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-4 py-2 rounded-[2px] text-xs font-semibold cursor-pointer"
                                >
                                    Done & Return to Directory
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* STEP 1: Basic Info */}
                            {step === 1 && (
                                <div className="space-y-4">
                                    {/* Photo upload strip */}
                                    <div className="border border-[#D1D5DB] rounded-[2px] p-3 flex items-center gap-4 bg-[#F9FAFB]">
                                        <div
                                            onClick={() => fileInputRef.current?.click()}
                                            className="w-16 h-16 border border-dashed border-[#D1D5DB] rounded-[2px] bg-white flex flex-col items-center justify-center text-slate-500 cursor-pointer hover:border-[#1D4ED8] shrink-0"
                                        >
                                            {avatarPreview ? (
                                                <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover rounded-[2px]" />
                                            ) : (
                                                <>
                                                    <Camera size={18} />
                                                    <span className="text-[10px] mt-1">Photo</span>
                                                </>
                                            )}
                                        </div>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handlePhotoUpload}
                                        />
                                        <div>
                                            <div className="font-medium text-xs text-slate-900">Staff Badge Portrait (Optional)</div>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Accepts JPG, PNG up to 5MB. Laser-encoded onto clinician RFID credential badge.
                                            </p>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">
                                            Full Legal Name <span className="text-red-600">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Dr. Marcus Vance"
                                            value={formData.fullName}
                                            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">
                                            Hospital Domain Email <span className="text-red-600">*</span>
                                        </label>
                                        <input
                                            type="email"
                                            placeholder="m.vance@medicore.org"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                            required
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-800 mb-1">Contact Number</label>
                                            <input
                                                type="tel"
                                                placeholder="+1 (555) 234-8901"
                                                value={formData.phone}
                                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-800 mb-1">Date of Birth</label>
                                            <input
                                                type="date"
                                                value={formData.dob}
                                                onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                                                className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                            />
                                        </div>
                                    </div>

                                    <div className="p-2.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[2px] text-[11px] text-slate-600">
                                        <strong>HIPAA & NPI Compliance:</strong> Contact details are handled in accordance with hospital staff registry encryption protocols.
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: Role & Department */}
                            {step === 2 && (
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">
                                            Primary Clinical Role <span className="text-red-600">*</span>
                                        </label>
                                        <select
                                            value={formData.role}
                                            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        >
                                            <option value="Doctor">Doctor (Attending / Specialist)</option>
                                            <option value="Nurse">Nurse (Registered Nurse / Triage)</option>
                                            <option value="Pathologist">Pathologist (Laboratory Specialist)</option>
                                            <option value="Lab Technician">Lab Technician (Diagnostics)</option>
                                            <option value="Pharmacist">Pharmacist (Pharmacy &amp; eMAR)</option>
                                            <option value="Insurance Coordinator">Insurance Coordinator (Claims &amp; Billing)</option>
                                            <option value="Administrative">Administrative (Operations / Audit)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">
                                            Department Assignment <span className="text-red-600">*</span>
                                        </label>
                                        <select
                                            value={formData.department}
                                            onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        >
                                            <option value="Cardiology">Cardiology</option>
                                            <option value="Emergency Care">Emergency Care</option>
                                            <option value="General Medicine">General Medicine</option>
                                            <option value="Neurology">Neurology</option>
                                            <option value="Orthopedics">Orthopedics</option>
                                            <option value="Pathology & Diagnostics">Pathology & Diagnostics</option>
                                            <option value="Inpatient Ward">Inpatient Ward</option>
                                            <option value="Administration">Administration</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">Designation / Title</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Senior Consultant, Attending Surgeon, Triage Lead"
                                            value={formData.designation}
                                            onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">Direct Reporting Head</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Chief Medical Officer, Department Chair"
                                            value={formData.reportingTo}
                                            onChange={(e) => setFormData({ ...formData, reportingTo: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* STEP 3: Access & Security */}
                            {step === 3 && (
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">Access Clearance Level</label>
                                        <select
                                            value={formData.accessLevel}
                                            onChange={(e) => setFormData({ ...formData, accessLevel: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        >
                                            <option value="Standard Clinical">Standard Clinical (Bedside & Charting)</option>
                                            <option value="Elevated Access">Elevated Access (Prescriptions & Diagnostic Order)</option>
                                            <option value="Restricted Administrative">Full Administrative Operations</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">Primary Authentication Method</label>
                                        <select
                                            value={formData.loginMethod}
                                            onChange={(e) => setFormData({ ...formData, loginMethod: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        >
                                            <option value="Badge / QR Login">Badge / QR Code Bedside Station Login</option>
                                            <option value="Manual 32-Char Token">Manual 32-Character Clinical Token</option>
                                            <option value="OAuth2 / Password">Password with 2-Factor Authentication</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">Shift Schedule Allocation</label>
                                        <select
                                            value={formData.shiftSchedule}
                                            onChange={(e) => setFormData({ ...formData, shiftSchedule: e.target.value })}
                                            className="w-full border border-[#D1D5DB] rounded-[2px] px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        >
                                            <option value="Full-Time (Day Shift)">Full-Time (Day Shift - 07:00 to 19:00)</option>
                                            <option value="Night Shift (Inpatient)">Night Shift (Inpatient - 19:00 to 07:00)</option>
                                            <option value="On-Call Emergency">Emergency On-Call Roster</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* STEP 4: Review */}
                            {step === 4 && (
                                <div className="space-y-4">
                                    <div className="bg-[#F9FAFB] border border-[#D1D5DB] rounded-[2px] p-4 text-xs space-y-2">
                                        <div className="font-semibold text-slate-900 border-b border-[#E5E7EB] pb-1">
                                            Verification Summary
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 text-slate-700">
                                            <div><strong className="text-slate-900">Name:</strong> {formData.fullName}</div>
                                            <div><strong className="text-slate-900">Email:</strong> {formData.email}</div>
                                            <div><strong className="text-slate-900">Role:</strong> {formData.role}</div>
                                            <div><strong className="text-slate-900">Department:</strong> {formData.department}</div>
                                            <div><strong className="text-slate-900">Title:</strong> {formData.designation || 'None'}</div>
                                            <div><strong className="text-slate-900">Access:</strong> {formData.accessLevel}</div>
                                            <div><strong className="text-slate-900">Auth Method:</strong> {formData.loginMethod}</div>
                                            <div><strong className="text-slate-900">Shift:</strong> {formData.shiftSchedule}</div>
                                        </div>
                                    </div>

                                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={formData.confirmed}
                                            onChange={(e) => setFormData({ ...formData, confirmed: e.target.checked })}
                                            className="mt-0.5"
                                        />
                                        <span>
                                            I confirm and attest that this clinician credential has been vetted and complies with hospital governance protocols.
                                        </span>
                                    </label>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* 4. Footer Actions */}
                {!isSuccess && (
                    <div className="px-6 py-3 border-t border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
                        <button
                            type="button"
                            onClick={step === 1 ? handleClose : handleBack}
                            className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                            {step === 1 ? 'Cancel' : '← Back'}
                        </button>

                        {step < 4 ? (
                            <button
                                type="button"
                                onClick={handleNext}
                                className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-4 py-1.5 rounded-[2px] text-xs font-semibold cursor-pointer"
                            >
                                {step === 1 ? 'Next: Role & Dept →' : step === 2 ? 'Next: Access & Security →' : 'Next: Review →'}
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleFinalSubmit}
                                disabled={isGenerating || !formData.confirmed}
                                className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-4 py-1.5 rounded-[2px] text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                                {isGenerating ? 'Registering...' : 'Confirm & Register Staff Member'}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

export default function AddMedicFormPage() {
    return <AddMedicModal isOpen={true} onClose={() => {}} />;
}

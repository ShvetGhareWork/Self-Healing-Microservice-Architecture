'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
    Search, Plus, RefreshCw, X, Check, HeartPulse, Bed,
    Shield, CheckCircle2, AlertCircle, Loader2, Sparkles, User
} from 'lucide-react';
import { 
    createAdmission, 
    CreateAdmissionPayload, 
    AdmissionPatient, 
    getAttendingDoctors, 
    AttendingDoctorOption,
    getAdmissionsList
} from '../../lib/api/admissionsApi';
import ThemedSelect from '@/components/ui/ThemedSelect';
import ComprehensiveAdmissionModal from '@/components/admissions/ComprehensiveAdmissionModal';

/* =========================================
   CENTERED MULTI-STEP ADMISSION MODAL
   ========================================= */

interface AddAdmissionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdmissionAdded?: (newAdmission: AdmissionPatient) => void;
}

export function AddAdmissionModal({ isOpen, onClose, onAdmissionAdded }: AddAdmissionModalProps) {
    const [step, setStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [createdResult, setCreatedResult] = useState<AdmissionPatient | null>(null);

    // Database doctors state
    const [doctors, setDoctors] = useState<AttendingDoctorOption[]>([]);
    const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setIsLoadingDoctors(true);
            getAttendingDoctors()
                .then(list => setDoctors(list))
                .catch(() => setDoctors([]))
                .finally(() => setIsLoadingDoctors(false));
        }
    }, [isOpen]);

    // Admission Form State
    const [formData, setFormData] = useState({
        fullName: '',
        dob: '',
        gender: 'Female',
        bloodGroup: 'O_POSITIVE',
        phone: '',
        address: '',

        emergencyName: '',
        emergencyRelationship: 'Spouse',
        emergencyPhone: '',

        bp: '',
        hr: '',
        temp: '',
        spo2: '',
        chiefComplaint: '',
        triageLevel: 'ESI Level 2 (Emergent)',
        admittingDiagnosis: '',

        attendingDoctorId: null as number | null,
        attendingDoctor: '',
        doctorSpecialty: '',

        ward: 'ICU',
        roomOrBay: '',
        bedNo: '',
        expectedDischargeDate: '',

        insuranceProvider: 'BlueCross Health',
        policyNumber: '',
        authorizationCode: '',
        confirmed: false
    });

    const steps = [
        { id: 1, label: '[1] Demographics', title: 'Patient Demographics & Emergency Contact' },
        { id: 2, label: '[2] Triage & Vitals', title: 'Initial Triage & Vital Signs Assessment' },
        { id: 3, label: '[3] Ward & Bed', title: 'Attending Physician & Bed Allocation' },
        { id: 4, label: '[4] Clearance & Confirm', title: 'Insurance Authorization & Admission Order' }
    ];

    const handleNext = () => {
        if (step === 1 && !formData.fullName.trim()) {
            setErrorMessage('Patient Legal Name is required.');
            return;
        }
        if (step === 2 && !formData.chiefComplaint.trim()) {
            setErrorMessage('Chief complaint is required.');
            return;
        }
        if (step === 3 && !formData.attendingDoctor.trim()) {
            setErrorMessage('Please assign an attending physician.');
            return;
        }
        setErrorMessage(null);
        setStep(s => Math.min(4, s + 1));
    };

    const handleBack = () => {
        setErrorMessage(null);
        setStep(s => Math.max(1, s - 1));
    };

    const handleFinalSubmit = async () => {
        setErrorMessage(null);
        setIsSubmitting(true);

        const payload: CreateAdmissionPayload = {
            fullName: formData.fullName,
            dob: formData.dob,
            gender: formData.gender,
            bloodGroup: formData.bloodGroup,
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
            admittingDiagnosis: formData.admittingDiagnosis || formData.chiefComplaint,

            attendingDoctorId: formData.attendingDoctorId,
            attendingDoctor: formData.attendingDoctor,
            doctorSpecialty: formData.doctorSpecialty,

            ward: formData.ward,
            roomOrBay: formData.roomOrBay,
            bedNo: formData.bedNo,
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
            }, 2000);
        } catch (err: any) {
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
        setFormData({
            fullName: '',
            dob: '',
            gender: 'Female',
            bloodGroup: 'O_POSITIVE',
            phone: '',
            address: '',
            emergencyName: '',
            emergencyRelationship: 'Spouse',
            emergencyPhone: '',
            bp: '',
            hr: '',
            temp: '',
            spo2: '',
            chiefComplaint: '',
            triageLevel: 'ESI Level 2 (Emergent)',
            admittingDiagnosis: '',
            attendingDoctorId: null,
            attendingDoctor: '',
            doctorSpecialty: '',
            ward: 'ICU',
            roomOrBay: '',
            bedNo: '',
            expectedDischargeDate: '',
            insuranceProvider: 'BlueCross Health',
            policyNumber: '',
            authorizationCode: '',
            confirmed: false
        });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto font-sans">
            <div className="relative w-full max-w-3xl bg-white rounded-[3px] border border-[#D1D5DB] shadow-lg overflow-hidden animate-in fade-in duration-150">
                {/* Header Strip matching Staff Registry Modal */}
                <div className="px-5 py-3 border-b border-[#D1D5DB] flex items-center justify-between bg-white">
                    <div>
                        <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                            MEDICORE HOSPITAL INFORMATION SYSTEM • PATIENT ADMISSION REGISTRY
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-0.5">
                            New Inpatient Admission
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Step {step} of 4 — {steps[step - 1].title}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 rounded-[3px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                        aria-label="Close dialog"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Step Indicators: Clean flat text tabs matching Staff Registry */}
                <div className="px-5 py-2 border-b border-[#D1D5DB] bg-slate-50 flex items-center gap-4 text-xs select-none overflow-x-auto">
                    {steps.map((s) => (
                        <button
                            key={s.id}
                            type="button"
                            onClick={() => s.id < step && setStep(s.id)}
                            disabled={s.id > step}
                            className={`whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                step === s.id
                                    ? 'text-[#1D4ED8] font-bold underline decoration-2 underline-offset-4'
                                    : s.id < step
                                    ? 'text-slate-800 font-medium hover:text-[#1D4ED8]'
                                    : 'text-slate-400 font-normal'
                            }`}
                        >
                            {s.label}
                        </button>
                    ))}
                </div>

                {/* Modal Body */}
                <div className="p-5 max-h-[65vh] overflow-y-auto text-xs text-slate-700 space-y-4">
                    {errorMessage && (
                        <div className="p-2.5 rounded-[3px] bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                            <AlertCircle size={14} className="shrink-0" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    {isSuccess && (
                        <div className="p-6 text-center space-y-3">
                            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                <Check size={24} strokeWidth={3} />
                            </div>
                            <div>
                                <h4 className="text-base font-bold text-slate-900">Inpatient Admitted Successfully</h4>
                                <p className="text-xs text-slate-500 mt-1">
                                    Patient <strong>{formData.fullName}</strong> is assigned to <strong>{formData.ward} - {formData.bedNo || 'Bed #Pending'}</strong>.
                                </p>
                            </div>
                            {createdResult && (
                                <div className="p-3 bg-slate-50 border border-[#D1D5DB] rounded-[3px] font-mono text-xs text-left max-w-sm mx-auto space-y-1">
                                    <div>MRN: <strong className="text-slate-900">{createdResult.id}</strong></div>
                                    <div>Ward / Bed: {createdResult.ward} - {createdResult.bedNo}</div>
                                    <div>Attending: {createdResult.attendingDoctor}</div>
                                </div>
                            )}
                        </div>
                    )}

                    {!isSuccess && step === 1 && (
                        <div className="space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Patient Legal Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.fullName}
                                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                        placeholder="e.g. Robert Karlos"
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Date of Birth *
                                    </label>
                                    <input
                                        type="date"
                                        value={formData.dob}
                                        onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Gender
                                    </label>
                                    <select
                                        value={formData.gender}
                                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    >
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Blood Type / Group *
                                    </label>
                                    <select
                                        value={formData.bloodGroup}
                                        onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    >
                                        <option value="A_POSITIVE">A+ (A Positive)</option>
                                        <option value="A_NEGATIVE">A- (A Negative)</option>
                                        <option value="B_POSITIVE">B+ (B Positive)</option>
                                        <option value="B_NEGATIVE">B- (B Negative)</option>
                                        <option value="AB_POSITIVE">AB+ (AB Positive)</option>
                                        <option value="AB_NEGATIVE">AB- (AB Negative)</option>
                                        <option value="O_POSITIVE">O+ (O Positive)</option>
                                        <option value="O_NEGATIVE">O- (O Negative)</option>
                                        <option value="UNKNOWN">Unknown / Unscreened</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Contact Phone
                                    </label>
                                    <input
                                        type="tel"
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        placeholder="+1 (555) 234-8901"
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Residential Address
                                </label>
                                <input
                                    type="text"
                                    value={formData.address}
                                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Street, City, Postal Code"
                                    className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                />
                            </div>

                            <div className="pt-2 border-t border-slate-100">
                                <span className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                                    Emergency Contact
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-[11px] text-slate-600 mb-1">Contact Name</label>
                                        <input
                                            type="text"
                                            value={formData.emergencyName}
                                            onChange={(e) => setFormData({ ...formData, emergencyName: e.target.value })}
                                            placeholder="Contact Name"
                                            className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] text-slate-600 mb-1">Relationship</label>
                                        <input
                                            type="text"
                                            value={formData.emergencyRelationship}
                                            onChange={(e) => setFormData({ ...formData, emergencyRelationship: e.target.value })}
                                            placeholder="Spouse, Parent, etc."
                                            className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] text-slate-600 mb-1">Emergency Phone</label>
                                        <input
                                            type="tel"
                                            value={formData.emergencyPhone}
                                            onChange={(e) => setFormData({ ...formData, emergencyPhone: e.target.value })}
                                            placeholder="+1 (555) 987-6543"
                                            className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {!isSuccess && step === 2 && (
                        <div className="space-y-3.5">
                            <span className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1">
                                Point-of-Care Vitals Telemetry
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <div className="p-2 border border-[#D1D5DB] rounded-[3px] bg-slate-50">
                                    <span className="text-[10px] font-semibold text-slate-500 uppercase block">BP (mmHg)</span>
                                    <input
                                        type="text"
                                        value={formData.bp}
                                        onChange={(e) => setFormData({ ...formData, bp: e.target.value })}
                                        placeholder="120/80"
                                        className="w-full mt-1 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none"
                                    />
                                </div>
                                <div className="p-2 border border-[#D1D5DB] rounded-[3px] bg-slate-50">
                                    <span className="text-[10px] font-semibold text-slate-500 uppercase block">Heart Rate (bpm)</span>
                                    <input
                                        type="text"
                                        value={formData.hr}
                                        onChange={(e) => setFormData({ ...formData, hr: e.target.value })}
                                        placeholder="78"
                                        className="w-full mt-1 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none"
                                    />
                                </div>
                                <div className="p-2 border border-[#D1D5DB] rounded-[3px] bg-slate-50">
                                    <span className="text-[10px] font-semibold text-slate-500 uppercase block">Temp (°F)</span>
                                    <input
                                        type="text"
                                        value={formData.temp}
                                        onChange={(e) => setFormData({ ...formData, temp: e.target.value })}
                                        placeholder="98.6"
                                        className="w-full mt-1 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none"
                                    />
                                </div>
                                <div className="p-2 border border-[#D1D5DB] rounded-[3px] bg-slate-50">
                                    <span className="text-[10px] font-semibold text-slate-500 uppercase block">SpO2 (%)</span>
                                    <input
                                        type="text"
                                        value={formData.spo2}
                                        onChange={(e) => setFormData({ ...formData, spo2: e.target.value })}
                                        placeholder="98"
                                        className="w-full mt-1 bg-white border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Chief Complaint & Symptoms *
                                </label>
                                <textarea
                                    rows={2}
                                    required
                                    value={formData.chiefComplaint}
                                    onChange={(e) => setFormData({ ...formData, chiefComplaint: e.target.value })}
                                    placeholder="e.g. Acute substernal chest pain radiating to left arm..."
                                    className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Triage Acuity Level
                                    </label>
                                    <select
                                        value={formData.triageLevel}
                                        onChange={(e) => setFormData({ ...formData, triageLevel: e.target.value })}
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    >
                                        <option value="ESI Level 1 (Resuscitation)">ESI Level 1 (Resuscitation)</option>
                                        <option value="ESI Level 2 (Emergent)">ESI Level 2 (Emergent)</option>
                                        <option value="ESI Level 3 (Urgent)">ESI Level 3 (Urgent)</option>
                                        <option value="ESI Level 4 (Less Urgent)">ESI Level 4 (Less Urgent)</option>
                                        <option value="ESI Level 5 (Non-Urgent)">ESI Level 5 (Non-Urgent)</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Admitting Diagnosis
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.admittingDiagnosis}
                                        onChange={(e) => setFormData({ ...formData, admittingDiagnosis: e.target.value })}
                                        placeholder="e.g. Acute Coronary Syndrome (ACS)"
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {!isSuccess && step === 3 && (
                        <div className="space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Attending Physician *
                                    </label>
                                    {isLoadingDoctors ? (
                                        <div className="p-2 text-xs text-slate-500">Loading doctor roster...</div>
                                    ) : (
                                        <select
                                            value={formData.attendingDoctorId || ''}
                                            onChange={(e) => {
                                                const id = Number(e.target.value);
                                                const doc = doctors.find(d => d.id === id);
                                                setFormData({
                                                    ...formData,
                                                    attendingDoctorId: id,
                                                    attendingDoctor: doc ? doc.name : '',
                                                    doctorSpecialty: doc ? doc.specialty : ''
                                                });
                                            }}
                                            className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                        >
                                            <option value="">Select Attending Physician</option>
                                            {doctors.map(d => (
                                                <option key={d.id} value={d.id}>
                                                    {d.name} ({d.specialty})
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Inpatient Ward *
                                    </label>
                                    <select
                                        value={formData.ward}
                                        onChange={(e) => setFormData({ ...formData, ward: e.target.value })}
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    >
                                        <option value="ICU">ICU (Intensive Care Unit)</option>
                                        <option value="Emergency Care">Emergency Care</option>
                                        <option value="General Ward">General Inpatient Ward</option>
                                        <option value="Cardiology">Cardiology Step-down</option>
                                        <option value="Maternity">Maternity & Pediatric</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Bed / Bay Assignment
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.bedNo}
                                        onChange={(e) => setFormData({ ...formData, bedNo: e.target.value })}
                                        placeholder="e.g. Bed #17"
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Expected Discharge Date
                                    </label>
                                    <input
                                        type="date"
                                        value={formData.expectedDischargeDate}
                                        onChange={(e) => setFormData({ ...formData, expectedDischargeDate: e.target.value })}
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {!isSuccess && step === 4 && (
                        <div className="space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Insurance Carrier
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.insuranceProvider}
                                        onChange={(e) => setFormData({ ...formData, insuranceProvider: e.target.value })}
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Policy / Member ID
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.policyNumber}
                                        onChange={(e) => setFormData({ ...formData, policyNumber: e.target.value })}
                                        placeholder="POL-99201"
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Pre-Auth Code
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.authorizationCode}
                                        onChange={(e) => setFormData({ ...formData, authorizationCode: e.target.value })}
                                        placeholder="AUTH-8821"
                                        className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                                    />
                                </div>
                            </div>

                            {/* Summary Review Box */}
                            <div className="p-3 bg-slate-50 border border-[#D1D5DB] rounded-[3px] space-y-1 text-xs">
                                <span className="font-bold text-slate-900 block mb-1">Admission Summary Review:</span>
                                <div>Patient: <strong>{formData.fullName}</strong> ({formData.gender}, DOB: {formData.dob || 'N/A'})</div>
                                <div>Complaint: {formData.chiefComplaint}</div>
                                <div>Triage: {formData.triageLevel}</div>
                                <div>Attending: <strong>{formData.attendingDoctor || 'Unassigned'}</strong></div>
                                <div>Location: {formData.ward} - {formData.bedNo || 'Bed #Pending'}</div>
                            </div>

                            <label className="flex items-start gap-2 pt-1 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.confirmed}
                                    onChange={(e) => setFormData({ ...formData, confirmed: e.target.checked })}
                                    className="mt-0.5 rounded-[2px] text-[#1D4ED8]"
                                />
                                <span className="text-[11px] text-slate-600">
                                    I confirm this inpatient admission meets hospital clinical admission criteria and that triage data has been verified.
                                </span>
                            </label>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                {!isSuccess && (
                    <div className="px-5 py-3 border-t border-[#D1D5DB] bg-slate-50 flex items-center justify-between">
                        {step > 1 ? (
                            <button
                                type="button"
                                onClick={handleBack}
                                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#D1D5DB] rounded-[3px] hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                                ← Back
                            </button>
                        ) : (
                            <div />
                        )}

                        {step < 4 ? (
                            <button
                                type="button"
                                onClick={handleNext}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 rounded-[3px] transition-colors cursor-pointer"
                            >
                                Next: {steps[step].title.split(' ')[0]} →
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleFinalSubmit}
                                disabled={!formData.confirmed || isSubmitting}
                                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-50 rounded-[3px] transition-colors flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                            >
                                {isSubmitting && <Loader2 size={13} className="animate-spin" />}
                                Authorize & Process Admission
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

/* =========================================
   MAIN ADMISSIONS PAGE COMPONENT
   ========================================= */

export default function AdmissionsPage() {
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [admissionsList, setAdmissionsList] = useState<AdmissionPatient[]>([]);
    const [isLoadingAdmissions, setIsLoadingAdmissions] = useState<boolean>(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedWard, setSelectedWard] = useState('All Wards');
    const [selectedStatus, setSelectedStatus] = useState('All Statuses');
    const [activePage, setActivePage] = useState(1);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const loadData = async () => {
        setIsLoadingAdmissions(true);
        try {
            const data = await getAdmissionsList({ size: 100 });
            if (data && Array.isArray(data.admissions)) {
                setAdmissionsList(data.admissions);
            }
        } catch (err) {
            console.error("Failed to load admissions:", err);
        } finally {
            setIsLoadingAdmissions(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [isAddModalOpen]);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleAdmissionAdded = (newAdmission: AdmissionPatient) => {
        setAdmissionsList(prev => [newAdmission, ...prev.filter(p => p.id !== newAdmission.id)]);
        showToast(`Patient "${newAdmission.fullName}" admitted successfully!`);
    };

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

            return matchesSearch && matchesWard && matchesStatus;
        });
    }, [admissionsList, searchQuery, selectedWard, selectedStatus]);

    const admittedCount = admissionsList.filter(a => a.admissionStatus === 'Admitted').length;
    const pendingCount = admissionsList.filter(a => a.admissionStatus === 'Pending').length;
    const icuCount = admissionsList.filter(a => (a.ward || '').toLowerCase().includes('icu')).length;
    const dischargedCount = admissionsList.filter(a => a.admissionStatus === 'Discharged').length;

    return (
        <div className="w-full space-y-3 font-sans text-slate-900">
            {/* Toast Notification */}
            {toastMessage && (
                <div
                    role="status"
                    className="fixed bottom-4 right-4 z-[120] bg-slate-900 text-white px-4 py-2.5 rounded-[3px] border border-slate-700 shadow-md text-xs flex items-center gap-2"
                >
                    <Sparkles size={14} className="text-blue-400" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Header: Exact Match to EHR Console */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                    <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                        PATIENT ADMISSIONS & INPATIENT CENSUS
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Hospital admissions desk, clinical triage levels, ward and bed allocation, attending links, and discharge tracking.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={loadData}
                        disabled={isLoadingAdmissions}
                        className="px-3 py-1.5 border border-[#D1D5DB] bg-white text-slate-700 rounded-[3px] text-xs font-medium hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                        <RefreshCw size={13} className={isLoadingAdmissions ? "animate-spin text-slate-500" : "text-slate-500"} />
                        <span>Refresh</span>
                    </button>

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-[3px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus size={14} strokeWidth={2.5} />
                        <span>New Patient Admission</span>
                    </button>
                </div>
            </div>

            {/* Metrics Strip: 4 Rectangular 1px Bordered Boxes */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        TOTAL ADMITTED
                    </div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                        {admittedCount}
                    </div>
                </div>

                <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        PENDING BED PREP
                    </div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                        {pendingCount}
                    </div>
                </div>

                <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        ICU OCCUPANCY
                    </div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                        {icuCount}
                    </div>
                </div>

                <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        DISCHARGED TODAY
                    </div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                        {dischargedCount}
                    </div>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 flex-1 max-w-lg">
                    <div className="relative flex-1">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by patient name, MRN, ward, bed..."
                            className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                        />
                    </div>

                    <ThemedSelect
                        value={selectedWard}
                        onChange={(val) => { setSelectedWard(val); setActivePage(1); }}
                        options={[
                            { value: "All Wards", label: "All Wards" },
                            { value: "ICU", label: "ICU" },
                            { value: "Emergency", label: "Emergency" },
                            { value: "General", label: "General Ward" },
                            { value: "Cardiology", label: "Cardiology" },
                            { value: "Maternity", label: "Maternity" },
                        ]}
                        className="min-w-[130px]"
                    />

                    <ThemedSelect
                        value={selectedStatus}
                        onChange={(val) => { setSelectedStatus(val); setActivePage(1); }}
                        options={[
                            { value: "All Statuses", label: "All Statuses" },
                            { value: "Admitted", label: "Admitted" },
                            { value: "Pending", label: "Pending" },
                            { value: "Discharged", label: "Discharged" },
                        ]}
                        className="min-w-[130px]"
                    />
                </div>

                <div className="text-[11px] text-slate-500 text-right">
                    Showing {filteredAdmissions.length} of {admissionsList.length} admissions
                </div>
            </div>

            {/* Admissions Table: Dense 1px Bordered EHR Format */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                <div className="overflow-x-auto w-full">
                    {isLoadingAdmissions && (
                        <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                            <Loader2 size={14} className="animate-spin text-[#1D4ED8]" />
                            <span>Loading patient census...</span>
                        </div>
                    )}
                    <table className="w-full text-left border-collapse min-w-[850px]">
                        <thead>
                            <tr className="bg-slate-50 border-b border-[#D1D5DB] text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                <th className="px-3 py-2">MRN</th>
                                <th className="px-3 py-2">PATIENT NAME & AGE</th>
                                <th className="px-3 py-2">TRIAGE LEVEL</th>
                                <th className="px-3 py-2">WARD & BED</th>
                                <th className="px-3 py-2">ATTENDING DOCTOR</th>
                                <th className="px-3 py-2">STATUS</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-xs">
                            {filteredAdmissions.length > 0 ? (
                                filteredAdmissions.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="px-3 py-2 font-mono text-xs font-bold text-slate-900">
                                            {item.id}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="font-semibold text-slate-900">{item.fullName}</div>
                                            <div className="text-[11px] text-slate-500">
                                                {item.gender} • {item.dob ? `${item.dob}` : 'N/A'}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2">
                                            <span className={`text-xs ${
                                                item.triageLevel.includes('1') || item.triageLevel.includes('2')
                                                    ? 'text-[#DC2626] font-semibold'
                                                    : 'text-slate-700'
                                            }`}>
                                                {item.triageLevel}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 font-medium text-slate-900">
                                            {item.ward} - {item.bedNo}
                                        </td>
                                        <td className="px-3 py-2 text-slate-800">
                                            {item.attendingDoctor}
                                        </td>
                                        <td className="px-3 py-2 font-medium">
                                            <span className={item.admissionStatus === 'Admitted' ? 'text-emerald-700' : 'text-slate-600'}>
                                                {item.admissionStatus}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-400 text-xs">
                                        No patient admissions found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="px-3 py-2 border-t border-[#D1D5DB] flex items-center justify-between text-xs text-slate-500 bg-slate-50">
                    <div>Showing {filteredAdmissions.length} admission records</div>
                    <div className="text-[11px] text-slate-500">Live Hospital Census</div>
                </div>
            </div>

            {/* ADD ADMISSION MODAL (10-Section Comprehensive EHR Intake + AI Text/Image Auto-Fill) */}
            <ComprehensiveAdmissionModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onAdmissionAdded={handleAdmissionAdded}
            />
        </div>
    );
}

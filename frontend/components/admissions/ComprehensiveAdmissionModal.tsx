"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  AdmissionPatient,
  AttendingDoctorOption,
  createAdmission,
  CreateAdmissionPayload,
  getAttendingDoctors,
} from "../../lib/api/admissionsApi";
import ThemedSelect from "@/components/ui/ThemedSelect";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

interface ComprehensiveAdmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdmissionAdded?: (newAdmission: AdmissionPatient) => void;
}

interface PendingDoc {
  file: File;
  documentCategory: string;
  documentType: string;
  documentNumber: string;
}

const SECTIONS = [
  { id: 1, label: "1. Identification" },
  { id: 2, label: "2. Address & Contacts" },
  { id: 3, label: "3. Medical History" },
  { id: 4, label: "4. Admission Details" },
  { id: 5, label: "5. Clinical Assessment" },
  { id: 6, label: "6. Insurance & Billing" },
  { id: 7, label: "7. Consents" },
  { id: 8, label: "8. Documents" },
  { id: 9, label: "9. Special & Belongings" },
  { id: 10, label: "10. Review & Confirm" },
];

export default function ComprehensiveAdmissionModal({
  isOpen,
  onClose,
  onAdmissionAdded,
}: ComprehensiveAdmissionModalProps) {
  const [step, setStep] = useState(1);
  const [emergencyFastTrack, setEmergencyFastTrack] = useState(false);
  const [doctors, setDoctors] = useState<AttendingDoctorOption[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<AdmissionPatient | null>(null);
  const tabStripRef = useRef<HTMLDivElement | null>(null);

  const scrollTabs = (dir: "left" | "right") => {
    if (!tabStripRef.current) return;
    tabStripRef.current.scrollBy({
      left: dir === "left" ? -220 : 220,
      behavior: "smooth",
    });
  };

  // AI Smart Intake States (Text + Image)
  const [aiRawText, setAiRawText] = useState("");
  const [aiTextLoading, setAiTextLoading] = useState(false);
  const [aiImageLoading, setAiImageLoading] = useState(false);
  const [aiImagePreview, setAiImagePreview] = useState<string | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);

  // Pending documents to upload after patient creation
  const [pendingDocs, setPendingDocs] = useState<PendingDoc[]>([]);
  const [docDraft, setDocDraft] = useState({
    documentCategory: "IDENTITY",
    documentType: "AADHAAR",
    documentNumber: "",
  });

  const [form, setForm] = useState({
    // 1. Identification
    firstName: "",
    middleName: "",
    lastName: "",
    previousName: "",
    dob: "",
    ageText: "",
    gender: "Female",
    sexAssignedAtBirth: "Female",
    bloodGroup: "O_POSITIVE",
    maritalStatus: "Single",
    nationality: "Indian",
    religion: "",
    preferredLanguage: "English",
    occupation: "",
    employerName: "",
    idType: "AADHAAR",
    idNumber: "",
    isUnidentified: false,

    // 2. Contact & Address & Emergency & Guardian
    primaryMobile: "",
    alternateMobile: "",
    email: "",
    communicationPreference: "Phone",
    permHouse: "",
    permStreet: "",
    permLandmark: "",
    permCity: "",
    permDistrict: "",
    permState: "",
    permPin: "",
    permCountry: "India",
    sameAsPermanent: true,
    currAddress: "",

    ec1Name: "",
    ec1Relation: "Spouse",
    ec1Phone: "",
    ec1Email: "",
    ec1AuthorizedRep: false,
    ec1ConsentToContact: true,

    ec2Name: "",
    ec2Relation: "Parent",
    ec2Phone: "",

    guardianName: "",
    guardianRelation: "Parent",
    guardianMobile: "",
    guardianIdType: "AADHAAR",
    guardianIdNumber: "",
    guardianConsentAuthority: false,

    // 3. Medical History
    allergyStatus: "UNKNOWN" as "UNKNOWN" | "NO_KNOWN_ALLERGIES" | "HAS_ALLERGIES",
    allergyDetails: "",
    existingConditions: "",
    currentlyTakingMeds: "No",
    currentMedications: "",
    familyDiabetes: "Unknown",
    familyHypertension: "Unknown",
    familyHeartDisease: "Unknown",
    smokingStatus: "Never",
    alcoholStatus: "Never",
    dietaryPreference: "Vegetarian",
    pregnancyStatus: "Not Applicable",
    lmpDate: "",

    // 4. Admission Details
    admissionType: "ELECTIVE",
    admissionCategory: "MEDICAL",
    admissionSource: "OPD",
    referringHospital: "",
    referringDoctor: "",
    department: "General Medicine",
    attendingDoctorId: null as number | null,
    attendingDoctor: "",
    doctorSpecialty: "",
    ward: "General Ward",
    roomNumber: "",
    bedNumber: "",
    bedCategory: "General",
    expectedLosDays: "",
    isolationRequirement: "None",
    specialCareRequirement: "None",
    admissionReason: "",
    chiefComplaint: "",
    symptomsDuration: "",
    provisionalDiagnosis: "",
    plannedProcedure: "",
    // Conditional emergency/MLC
    arrivalMode: "Walk-in",
    mlcCase: false,
    policeReference: "",

    // 5. Clinical Assessment (Vitals & Exam)
    temp: "",
    bp: "",
    hr: "",
    rr: "",
    spo2: "",
    heightCm: "",
    weightKg: "",
    painScore: "",
    bloodGlucose: "",
    consciousnessLevel: "Alert & Oriented",
    triageLevel: "ESI Level 3 (Urgent)",
    clinicalExamNotes: "",

    // 6. Insurance, Govt Scheme & Billing
    paymentCategory: "SELF_PAY",
    insuranceAvailable: false,
    insuranceProvider: "",
    policyNumber: "",
    policyholderName: "",
    tpaName: "",
    sumInsured: "",
    cashlessFacility: false,
    preAuthCode: "",
    govtSchemeName: "",
    govtBeneficiaryId: "",
    depositAmount: "",
    paymentMode: "UPI",
    guarantorName: "",
    guarantorRelation: "",
    guarantorMobile: "",

    // 7. Consents
    consentGeneralAdmission: false,
    consentMedicalTreatment: false,
    consentDiagnostics: false,
    consentSurgery: false,
    consentPrivacy: false,
    consentInsurance: false,
    consentFinancial: false,
    consentLanguage: "English",
    consentWitness: "",

    // 9. Special Requirements & Belongings
    mobilityAssistance: "None",
    hearingVisionAssistance: "None",
    fallRisk: false,
    dietaryRestrictions: "",
    belongingsList: "",
    valuablesDeposited: "",
    belongingsReceivedBy: "",

    // 10. Confirm
    confirmed: false,
  });

  useEffect(() => {
    if (isOpen) {
      getAttendingDoctors()
        .then(setDoctors)
        .catch(() => setDoctors([]));
    }
  }, [isOpen]);

  const computedBmi = useMemo(() => {
    const h = parseFloat(form.heightCm);
    const w = parseFloat(form.weightKg);
    if (h > 0 && w > 0) {
      const m = h / 100;
      return (w / (m * m)).toFixed(1);
    }
    return "—";
  }, [form.heightCm, form.weightKg]);

  const applyExtractedJson = (data: Record<string, any>) => {
    let filledCount = 0;
    const next = { ...form };

    const setIf = (key: keyof typeof form, val: any) => {
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        (next as any)[key] = val;
        filledCount++;
      }
    };

    setIf("firstName", data.firstName);
    setIf("middleName", data.middleName);
    setIf("lastName", data.lastName);
    setIf("previousName", data.previousName);
    setIf("dob", data.birthDate);
    setIf("gender", data.gender);
    setIf("sexAssignedAtBirth", data.sexAssignedAtBirth);
    setIf("bloodGroup", data.bloodGroup);
    setIf("maritalStatus", data.maritalStatus);
    setIf("nationality", data.nationality);
    setIf("religion", data.religion);
    setIf("preferredLanguage", data.preferredLanguage);
    setIf("occupation", data.occupation);
    setIf("employerName", data.employerName);
    setIf("idType", data.idType);
    setIf("idNumber", data.idNumber);
    setIf("primaryMobile", data.primaryMobile);
    setIf("alternateMobile", data.alternateMobile);
    setIf("email", data.email);
    setIf("communicationPreference", data.communicationPreference);

    if (data.permanentAddress) {
      setIf("permHouse", data.permanentAddress.houseFlatNo);
      setIf("permStreet", data.permanentAddress.streetLocality);
      setIf("permLandmark", data.permanentAddress.landmark);
      setIf("permCity", data.permanentAddress.cityVillage);
      setIf("permDistrict", data.permanentAddress.district);
      setIf("permState", data.permanentAddress.state);
      setIf("permPin", data.permanentAddress.pinCode);
      setIf("permCountry", data.permanentAddress.country);
    }

    if (data.emergencyContact1) {
      setIf("ec1Name", data.emergencyContact1.name);
      setIf("ec1Relation", data.emergencyContact1.relationship);
      setIf("ec1Phone", data.emergencyContact1.primaryPhone);
      setIf("ec1Email", data.emergencyContact1.email);
      if (typeof data.emergencyContact1.isAuthorizedRepresentative === "boolean") {
        next.ec1AuthorizedRep = data.emergencyContact1.isAuthorizedRepresentative;
      }
    }
    if (data.emergencyContact2) {
      setIf("ec2Name", data.emergencyContact2.name);
      setIf("ec2Relation", data.emergencyContact2.relationship);
      setIf("ec2Phone", data.emergencyContact2.primaryPhone);
    }

    if (data.allergyStatus) {
      setIf("allergyStatus", data.allergyStatus);
    }
    if (data.allergyDetailsText) {
      next.allergyStatus = "HAS_ALLERGIES";
      setIf("allergyDetails", data.allergyDetailsText);
    } else if (Array.isArray(data.allergies) && data.allergies.length > 0) {
      next.allergyStatus = "HAS_ALLERGIES";
      next.allergyDetails = data.allergies
        .map((a: any) => `${a.category || "Allergy"}: ${a.trigger} (${a.severity || "Moderate"})`)
        .join("; ");
      filledCount++;
    }
    if (data.existingConditionsText) {
      setIf("existingConditions", data.existingConditionsText);
    } else if (Array.isArray(data.existingConditions) && data.existingConditions.length > 0) {
      next.existingConditions = data.existingConditions
        .map((c: any) => `${c.name}${c.status ? ` [${c.status}]` : ""}`)
        .join("; ");
      filledCount++;
    }
    if (data.currentMedicationsText) {
      next.currentlyTakingMeds = "Yes";
      setIf("currentMedications", data.currentMedicationsText);
    } else if (Array.isArray(data.medications) && data.medications.length > 0) {
      next.currentlyTakingMeds = "Yes";
      next.currentMedications = data.medications
        .map((m: any) => `${m.name} ${m.dosage || ""} ${m.frequency || ""}`.trim())
        .join("; ");
      filledCount++;
    }
    if (data.lifestyle) {
      setIf("smokingStatus", data.lifestyle.smokingStatus);
      setIf("alcoholStatus", data.lifestyle.alcoholStatus);
      setIf("dietaryPreference", data.lifestyle.dietaryPreference);
    }
    if (data.familyHistory) {
      setIf("familyDiabetes", data.familyHistory.diabetes);
      setIf("familyHypertension", data.familyHistory.hypertension);
      setIf("familyHeartDisease", data.familyHistory.heartDisease);
    }
    if (data.belongingsText) {
      setIf("belongingsList", data.belongingsText);
    }
    if (data.consentGeneralAdmission) { next.consentGeneralAdmission = true; filledCount++; }
    if (data.consentMedicalTreatment) { next.consentMedicalTreatment = true; filledCount++; }
    if (data.consentSurgery) { next.consentSurgery = true; filledCount++; }

    if (data.vitals) {
      setIf("temp", data.vitals.temperature);
      setIf("bp", data.vitals.bp);
      setIf("hr", data.vitals.heartRate);
      setIf("rr", data.vitals.respiratoryRate);
      setIf("spo2", data.vitals.spo2);
      setIf("heightCm", data.vitals.heightCm);
      setIf("weightKg", data.vitals.weightKg);
      setIf("bloodGlucose", data.vitals.bloodGlucose);
    }

    if (data.admission) {
      setIf("admissionType", data.admission.admissionType);
      setIf("admissionCategory", data.admission.admissionCategory);
      setIf("department", data.admission.department);
      setIf("chiefComplaint", data.admission.chiefComplaint);
      setIf("provisionalDiagnosis", data.admission.provisionalDiagnosis);
      setIf("admissionReason", data.admission.admittingReason || data.admission.chiefComplaint);
    }

    if (data.insurance) {
      if (data.insurance.provider || data.insurance.policyNumber) {
        next.insuranceAvailable = true;
        next.paymentCategory = "INSURANCE";
      }
      setIf("insuranceProvider", data.insurance.provider);
      setIf("policyNumber", data.insurance.policyNumber);
      setIf("tpaName", data.insurance.tpaName);
      if (data.insurance.schemeName) {
        next.paymentCategory = "GOVERNMENT_SCHEME";
        setIf("govtSchemeName", data.insurance.schemeName);
        setIf("govtBeneficiaryId", data.insurance.beneficiaryId);
      }
    }

    if (data.specialRequirements) {
      setIf("mobilityAssistance", data.specialRequirements.mobilityAssistance);
      setIf("dietaryRestrictions", data.specialRequirements.dietaryRequirements);
      setIf("isolationRequirement", data.specialRequirements.isolationPrecautions);
      if (typeof data.specialRequirements.fallRisk === "boolean") {
        next.fallRisk = data.specialRequirements.fallRisk;
      }
    }

    setForm(next);
    setAiStatusMsg(
      `AI extracted & populated ${filledCount} field(s) (${data._extractionSource || "AI"}). Please review before confirming.`
    );
  };

  const handleAiTextExtract = async () => {
    if (!aiRawText.trim()) return;
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    setAiTextLoading(true);
    setErrorMessage(null);
    setAiStatusMsg(null);
    try {
      const res = await fetch(`${API_BASE}/patients/ai-extract/text`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ rawText: aiRawText }),
      });
      if (!res.ok) throw new Error(`AI text extraction failed (HTTP ${res.status})`);
      const data = await res.json();
      applyExtractedJson(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "AI text extraction failed");
    } finally {
      setAiTextLoading(false);
    }
  };

  const handleAiImageUpload = async (file: File) => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    setAiImageLoading(true);
    setErrorMessage(null);
    setAiStatusMsg(null);
    setAiImagePreview(URL.createObjectURL(file));

    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch(`${API_BASE}/patients/ai-extract/image`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: fd,
      });
      if (!res.ok) throw new Error(`AI image extraction failed (HTTP ${res.status})`);
      const data = await res.json();
      applyExtractedJson(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "AI image extraction failed");
    } finally {
      setAiImageLoading(false);
    }
  };

  const handleFinalSubmit = async () => {
    setErrorMessage(null);
    const fullName = [form.firstName, form.middleName, form.lastName]
      .filter((s) => s.trim())
      .join(" ")
      .trim() || (form.isUnidentified ? "Unidentified Emergency Patient" : "");

    if (!emergencyFastTrack) {
      if (!fullName) {
        setErrorMessage("Patient First/Last Name is required for standard admission.");
        setStep(1);
        return;
      }
      if (!form.primaryMobile.trim()) {
        setErrorMessage("Primary Mobile Number is required for standard admission.");
        setStep(2);
        return;
      }
      if (!form.chiefComplaint.trim() && !form.admissionReason.trim()) {
        setErrorMessage("Admission Reason / Chief Complaint is required.");
        setStep(4);
        return;
      }
    } else if (!form.chiefComplaint.trim()) {
      setErrorMessage("Chief Complaint is required even in Emergency Fast-Track.");
      setStep(4);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreateAdmissionPayload = {
        fullName,
        dob: form.dob || "",
        gender: form.gender,
        bloodGroup: form.bloodGroup,
        contactNumber: form.primaryMobile || "",
        address: [form.permHouse, form.permStreet, form.permCity, form.permState, form.permPin]
          .filter(Boolean)
          .join(", ") || "",
        emergencyContactName: form.ec1Name || "",
        emergencyRelationship: form.ec1Relation || "Relative",
        emergencyContactPhone: form.ec1Phone || "",
        vitalsBloodPressure: form.bp || undefined,
        vitalsHeartRate: form.hr || undefined,
        vitalsTemperature: form.temp || undefined,
        vitalsSpO2: form.spo2 || undefined,
        chiefComplaint: form.chiefComplaint || form.admissionReason || "Clinical admission",
        triageLevel: emergencyFastTrack ? "ESI Level 1 (Resuscitation)" : form.triageLevel,
        admittingDiagnosis: form.provisionalDiagnosis || "",
        attendingDoctorId: form.attendingDoctorId || undefined,
        attendingDoctor: form.attendingDoctor || "On-Call Attending",
        doctorSpecialty: form.doctorSpecialty || form.department,
        ward: form.ward,
        roomOrBay: form.roomNumber || undefined,
        bedNo: form.bedNumber || "",
        expectedDischargeDate: "",
        insuranceProvider: form.insuranceProvider || "Self-Pay",
        policyNumber: form.policyNumber || undefined,
        authorizationCode: form.preAuthCode || undefined,
        consentConfirmed: form.confirmed,
      };

      const created = await createAdmission(payload);

      // Persist comprehensive profile details to patient-service
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const numericId = Number(created.id);
      if (!Number.isNaN(numericId) && numericId > 0) {
        await fetch(`${API_BASE}/patients/${numericId}/full-profile`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            firstName: form.firstName || fullName,
            middleName: form.middleName,
            lastName: form.lastName,
            previousName: form.previousName,
            gender: form.gender,
            sexAssignedAtBirth: form.sexAssignedAtBirth,
            birthDate: form.dob || null,
            bloodGroupType: form.bloodGroup,
            maritalStatus: form.maritalStatus,
            nationality: form.nationality,
            religion: form.religion,
            preferredLanguage: form.preferredLanguage,
            occupation: form.occupation,
            employerName: form.employerName,
            idType: form.idType,
            idNumber: form.idNumber,
            primaryMobile: form.primaryMobile,
            alternateMobile: form.alternateMobile,
            communicationPreference: form.communicationPreference,
            isUnidentified: form.isUnidentified,
            profileDetails: {
              addresses: {
                permanent: {
                  houseFlatNo: form.permHouse,
                  streetLocality: form.permStreet,
                  landmark: form.permLandmark,
                  cityVillage: form.permCity,
                  district: form.permDistrict,
                  state: form.permState,
                  pinCode: form.permPin,
                  country: form.permCountry,
                },
                sameAsPermanent: form.sameAsPermanent,
                currentAddress: form.sameAsPermanent ? "Same as permanent" : form.currAddress,
              },
              emergencyContacts: [
                {
                  priority: "PRIMARY",
                  name: form.ec1Name,
                  relationship: form.ec1Relation,
                  primaryPhone: form.ec1Phone,
                  email: form.ec1Email,
                  isAuthorizedRepresentative: form.ec1AuthorizedRep,
                  consentToContact: form.ec1ConsentToContact,
                },
                ...(form.ec2Name
                  ? [{ priority: "SECONDARY", name: form.ec2Name, relationship: form.ec2Relation, primaryPhone: form.ec2Phone }]
                  : []),
              ],
              guardian: form.guardianName
                ? {
                    fullName: form.guardianName,
                    relationship: form.guardianRelation,
                    mobile: form.guardianMobile,
                    idType: form.guardianIdType,
                    idNumber: form.guardianIdNumber,
                    hasConsentAuthority: form.guardianConsentAuthority,
                  }
                : null,
              medicalHistory: {
                allergyStatus: form.allergyStatus,
                allergyDetails: form.allergyDetails,
                existingConditions: form.existingConditions,
                currentlyTakingMeds: form.currentlyTakingMeds,
                currentMedications: form.currentMedications,
                familyHistory: {
                  diabetes: form.familyDiabetes,
                  hypertension: form.familyHypertension,
                  heartDisease: form.familyHeartDisease,
                },
                lifestyle: {
                  smokingStatus: form.smokingStatus,
                  alcoholStatus: form.alcoholStatus,
                  dietaryPreference: form.dietaryPreference,
                },
                womensHealth: {
                  pregnancyStatus: form.pregnancyStatus,
                  lmpDate: form.lmpDate,
                },
              },
              clinicalAssessment: {
                temp: form.temp,
                bp: form.bp,
                hr: form.hr,
                rr: form.rr,
                spo2: form.spo2,
                heightCm: form.heightCm,
                weightKg: form.weightKg,
                bmi: computedBmi,
                painScore: form.painScore,
                bloodGlucose: form.bloodGlucose,
                consciousnessLevel: form.consciousnessLevel,
                clinicalExamNotes: form.clinicalExamNotes,
              },
              consents: {
                generalAdmission: form.consentGeneralAdmission,
                medicalTreatment: form.consentMedicalTreatment,
                diagnostics: form.consentDiagnostics,
                surgery: form.consentSurgery,
                privacyNotice: form.consentPrivacy,
                insuranceAuth: form.consentInsurance,
                financialResponsibility: form.consentFinancial,
                language: form.consentLanguage,
                witness: form.consentWitness,
              },
              specialRequirements: {
                mobilityAssistance: form.mobilityAssistance,
                hearingVisionAssistance: form.hearingVisionAssistance,
                fallRisk: form.fallRisk,
                dietaryRestrictions: form.dietaryRestrictions,
              },
              belongings: {
                items: form.belongingsList,
                valuablesDeposited: form.valuablesDeposited,
                receivedBy: form.belongingsReceivedBy,
              },
              emergencyFastTrack,
            },
          }),
        }).catch(() => {});

        // Upload attached documents
        for (const doc of pendingDocs) {
          const fd = new FormData();
          fd.append("file", doc.file);
          fd.append("documentCategory", doc.documentCategory);
          fd.append("documentType", doc.documentType);
          if (doc.documentNumber) fd.append("documentNumber", doc.documentNumber);
          await fetch(`${API_BASE}/patients/${numericId}/documents`, {
            method: "POST",
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            body: fd,
          }).catch(() => {});
        }
      }

      setCreatedResult(created);
      setIsSuccess(true);
      onAdmissionAdded?.(created);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to complete admission");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] shadow-2xl w-full max-w-[96vw] xl:max-w-[1440px] min-h-[85vh] max-h-[95vh] flex flex-col text-[13px]">
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#D1D5DB] bg-[#F9FAFB] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide">
              MediCore Comprehensive Patient Admission (10-Section EHR Intake)
            </h2>
            <p className="text-xs text-slate-500">
              Supports AI Text &amp; Medical Image Auto-Fill, Emergency Fast-Track, and Conditional Clinical Sections.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] border border-amber-300 bg-amber-50 text-amber-900 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={emergencyFastTrack}
                onChange={(e) => setEmergencyFastTrack(e.target.checked)}
              />
              <span>Emergency Fast-Track Mode</span>
            </label>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-900 bg-transparent border-none cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* AI Smart Intake Bar: 1. AI Text Drop Box + 2. AI Medical Image Dropzone */}
        {!isSuccess && (
          <div className="px-4 py-2.5 border-b border-[#E5E7EB] bg-blue-50/40 grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Field 1: AI Text Box */}
            <div className="border border-blue-200 bg-white rounded-[2px] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 flex items-center gap-1">
                  <Sparkles size={13} className="text-[#1D4ED8]" />
                  AI Text Auto-Fill Drop Box
                </span>
                <button
                  type="button"
                  onClick={handleAiTextExtract}
                  disabled={aiTextLoading || !aiRawText.trim()}
                  className="px-2.5 py-1 bg-[#1D4ED8] text-white rounded-[2px] text-[11px] font-medium cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                >
                  {aiTextLoading && <Loader2 size={11} className="animate-spin" />}
                  <span>AI Fetch &amp; Fill</span>
                </button>
              </div>
              <textarea
                rows={2}
                value={aiRawText}
                onChange={(e) => setAiRawText(e.target.value)}
                placeholder="Paste referral note, intake message, vitals, allergies, or patient details here and click 'AI Fetch & Fill'..."
                className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1 text-[11px] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            {/* Field 2: AI Medical Image Dropzone */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleAiImageUpload(file);
              }}
              className="border border-dashed border-blue-300 bg-white rounded-[2px] p-2.5 flex items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="font-semibold text-slate-800 flex items-center gap-1">
                  <ImagePlus size={13} className="text-[#1D4ED8]" />
                  AI Medical Image / Scan Dropzone
                </div>
                <p className="text-[11px] text-slate-500">
                  Drop or upload a prescription, discharge summary, lab slip, or ID/insurance card image to auto-fill.
                </p>
                <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 border border-[#D1D5DB] rounded-[2px] text-[11px] font-medium cursor-pointer">
                  {aiImageLoading ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
                  <span>{aiImageLoading ? "Scanning Image..." : "Choose Image"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleAiImageUpload(f);
                    }}
                  />
                </label>
              </div>
              {aiImagePreview && (
                <img
                  src={aiImagePreview}
                  alt="Uploaded medical intake preview"
                  className="w-16 h-16 object-cover border border-[#D1D5DB] rounded-[2px] shrink-0"
                />
              )}
            </div>
          </div>
        )}

        {/* Section Tabs — Flat MediCore EHR Underline Strip (No Native Scrollbar) */}
        {!isSuccess && (
          <div className="border-b border-[#D1D5DB] bg-white flex items-center select-none">
            <button
              type="button"
              onClick={() => scrollTabs("left")}
              aria-label="Scroll sections left"
              className="px-2 py-2.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 border-r border-[#E5E7EB] bg-white cursor-pointer shrink-0"
            >
              <ChevronLeft size={14} />
            </button>

            <div
              ref={tabStripRef}
              className="flex-1 flex items-center gap-5 px-4 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
            >
              {SECTIONS.map((s) => {
                const isActive = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`py-2.5 text-[12px] whitespace-nowrap transition-colors cursor-pointer bg-transparent border-x-0 border-t-0 ${
                      isActive
                        ? "text-[#1D4ED8] font-semibold border-b-2 border-[#1D4ED8] -mb-[1px]"
                        : "text-slate-600 hover:text-slate-900 font-normal border-b-2 border-transparent -mb-[1px]"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollTabs("right")}
              aria-label="Scroll sections right"
              className="px-2 py-2.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 border-l border-[#E5E7EB] bg-white cursor-pointer shrink-0"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full">
          {aiStatusMsg && (
            <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-3 py-2 rounded-[2px] flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
              <span>{aiStatusMsg}</span>
            </div>
          )}
          {errorMessage && (
            <div className="bg-red-50 border border-red-300 text-red-800 px-3 py-2 rounded-[2px] flex items-center gap-2">
              <AlertCircle size={14} className="text-red-700 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {isSuccess ? (
            <div className="p-6 text-center space-y-2">
              <CheckCircle2 size={36} className="text-emerald-600 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">
                Admission Registered Successfully
              </h3>
              <p className="text-slate-600">
                Patient <strong>{createdResult?.fullName}</strong> has been admitted to{" "}
                <strong>{form.ward}</strong>.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-4 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] font-medium cursor-pointer"
              >
                Close &amp; Refresh Roster
              </button>
            </div>
          ) : (
            <>
              {step === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3 flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={form.isUnidentified}
                        onChange={(e) => setForm({ ...form, isUnidentified: e.target.checked })}
                      />
                      <span>Unidentified / Unconscious Patient (allow temporary registration)</span>
                    </label>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">First Name {!emergencyFastTrack && "*"}</label>
                    <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Middle Name</label>
                    <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.middleName} onChange={(e) => setForm({ ...form, middleName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Last Name / Surname</label>
                    <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Previous / Maiden Name</label>
                    <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.previousName} onChange={(e) => setForm({ ...form, previousName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Date of Birth</label>
                    <input type="date" className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Gender</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.gender}
                      onChange={(val) => setForm({ ...form, gender: val })}
                      options={["Female", "Male", "Other"]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Blood Group</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.bloodGroup}
                      onChange={(val) => setForm({ ...form, bloodGroup: val })}
                      options={[
                        { value: "O_POSITIVE", label: "O+" },
                        { value: "O_NEGATIVE", label: "O-" },
                        { value: "A_POSITIVE", label: "A+" },
                        { value: "A_NEGATIVE", label: "A-" },
                        { value: "B_POSITIVE", label: "B+" },
                        { value: "B_NEGATIVE", label: "B-" },
                        { value: "AB_POSITIVE", label: "AB+" },
                        { value: "AB_NEGATIVE", label: "AB-" },
                        { value: "UNKNOWN", label: "Unknown" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Marital Status</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.maritalStatus}
                      onChange={(val) => setForm({ ...form, maritalStatus: val })}
                      options={["Single", "Married", "Divorced", "Widowed", "Other"]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Nationality &amp; Language</label>
                    <div className="flex gap-1.5">
                      <input placeholder="Nationality" className="w-1/2 border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} />
                      <input placeholder="Language" className="w-1/2 border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Occupation / Employer</label>
                    <input placeholder="Occupation" className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">ID Type (Aadhaar Optional)</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.idType}
                      onChange={(val) => setForm({ ...form, idType: val })}
                      options={[
                        { value: "AADHAAR", label: "Aadhaar (Optional)" },
                        { value: "PASSPORT", label: "Passport" },
                        { value: "VOTER_ID", label: "Voter ID" },
                        { value: "DRIVING_LICENSE", label: "Driving Licence" },
                        { value: "OTHER", label: "Other / Hospital ID" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">ID Number</label>
                    <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5 font-mono" value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Primary Mobile {!emergencyFastTrack && "*"}</label>
                      <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.primaryMobile} onChange={(e) => setForm({ ...form, primaryMobile: e.target.value })} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Alternate Mobile</label>
                      <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.alternateMobile} onChange={(e) => setForm({ ...form, alternateMobile: e.target.value })} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Email</label>
                      <input type="email" className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Comm Preference</label>
                      <ThemedSelect
                        value={form.communicationPreference}
                        onChange={(val) => setForm({ ...form, communicationPreference: val })}
                        options={["Phone", "SMS", "Email"]}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[#E5E7EB] pt-2">
                    <input placeholder="House / Flat No" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.permHouse} onChange={(e) => setForm({ ...form, permHouse: e.target.value })} />
                    <input placeholder="Street / Locality" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.permStreet} onChange={(e) => setForm({ ...form, permStreet: e.target.value })} />
                    <input placeholder="Landmark" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.permLandmark} onChange={(e) => setForm({ ...form, permLandmark: e.target.value })} />
                    <input placeholder="City / Village" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.permCity} onChange={(e) => setForm({ ...form, permCity: e.target.value })} />
                    <input placeholder="District" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.permDistrict} onChange={(e) => setForm({ ...form, permDistrict: e.target.value })} />
                    <input placeholder="State" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.permState} onChange={(e) => setForm({ ...form, permState: e.target.value })} />
                    <input placeholder="PIN Code" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5 font-mono" value={form.permPin} onChange={(e) => setForm({ ...form, permPin: e.target.value })} />
                    <input placeholder="Country" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.permCountry} onChange={(e) => setForm({ ...form, permCountry: e.target.value })} />
                  </div>
                  <label className="inline-flex items-center gap-2 font-medium">
                    <input type="checkbox" checked={form.sameAsPermanent} onChange={(e) => setForm({ ...form, sameAsPermanent: e.target.checked })} />
                    <span>Current address is same as permanent address</span>
                  </label>
                  {!form.sameAsPermanent && (
                    <input placeholder="Current Residential Address" className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.currAddress} onChange={(e) => setForm({ ...form, currAddress: e.target.value })} />
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-[#E5E7EB] pt-2">
                    <input placeholder="Emergency Contact #1 Name" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.ec1Name} onChange={(e) => setForm({ ...form, ec1Name: e.target.value })} />
                    <input placeholder="Relationship (Spouse/Parent)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.ec1Relation} onChange={(e) => setForm({ ...form, ec1Relation: e.target.value })} />
                    <input placeholder="Emergency #1 Phone" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.ec1Phone} onChange={(e) => setForm({ ...form, ec1Phone: e.target.value })} />
                    <input placeholder="Emergency Contact #2 Name (Optional)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.ec2Name} onChange={(e) => setForm({ ...form, ec2Name: e.target.value })} />
                    <input placeholder="EC #2 Relationship" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.ec2Relation} onChange={(e) => setForm({ ...form, ec2Relation: e.target.value })} />
                    <input placeholder="EC #2 Phone" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.ec2Phone} onChange={(e) => setForm({ ...form, ec2Phone: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-[#E5E7EB] pt-2">
                    <input placeholder="Guardian Full Name (If Minor / Incapacitated)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
                    <input placeholder="Guardian Mobile" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.guardianMobile} onChange={(e) => setForm({ ...form, guardianMobile: e.target.value })} />
                    <label className="inline-flex items-center gap-1.5 text-[11px]">
                      <input type="checkbox" checked={form.guardianConsentAuthority} onChange={(e) => setForm({ ...form, guardianConsentAuthority: e.target.checked })} />
                      <span>Legally Authorized to Provide Consent</span>
                    </label>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Allergy Status (Unknown != NKA)</label>
                      <ThemedSelect
                        value={form.allergyStatus}
                        onChange={(val) => setForm({ ...form, allergyStatus: val as any })}
                        options={[
                          { value: "UNKNOWN", label: "Unknown / Not Yet Assessed" },
                          { value: "NO_KNOWN_ALLERGIES", label: "No Known Allergies (NKA)" },
                          { value: "HAS_ALLERGIES", label: "Known Allergies Present" },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Allergy Details (Drug / Food / Latex / Severity)</label>
                      <input disabled={form.allergyStatus !== "HAS_ALLERGIES"} className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5 disabled:bg-slate-100" value={form.allergyDetails} onChange={(e) => setForm({ ...form, allergyDetails: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Existing Conditions / Surgeries / Hospitalizations</label>
                    <textarea rows={2} className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.existingConditions} onChange={(e) => setForm({ ...form, existingConditions: e.target.value })} placeholder="Diabetes, Hypertension, Asthma, Previous surgeries..." />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Current Medications &amp; Supplements</label>
                    <textarea rows={2} className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.currentMedications} onChange={(e) => setForm({ ...form, currentMedications: e.target.value })} placeholder="Medicine name, dose, frequency, route..." />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <ThemedSelect
                      className="w-full"
                      value={form.smokingStatus}
                      onChange={(val) => setForm({ ...form, smokingStatus: val })}
                      options={[
                        { value: "Never", label: "Smoking: Never" },
                        { value: "Former", label: "Smoking: Former" },
                        { value: "Current", label: "Smoking: Current" },
                      ]}
                    />
                    <ThemedSelect
                      className="w-full"
                      value={form.alcoholStatus}
                      onChange={(val) => setForm({ ...form, alcoholStatus: val })}
                      options={[
                        { value: "Never", label: "Alcohol: Never" },
                        { value: "Former", label: "Alcohol: Former" },
                        { value: "Current", label: "Alcohol: Current" },
                      ]}
                    />
                    <ThemedSelect
                      className="w-full"
                      value={form.dietaryPreference}
                      onChange={(val) => setForm({ ...form, dietaryPreference: val })}
                      options={["Vegetarian", "Non-vegetarian", "Vegan"]}
                    />
                    <ThemedSelect
                      className="w-full"
                      value={form.pregnancyStatus}
                      onChange={(val) => setForm({ ...form, pregnancyStatus: val })}
                      options={["Not Applicable", "Not Pregnant", "Pregnant", "Unknown"]}
                    />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Admission Type</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.admissionType}
                      onChange={(val) => setForm({ ...form, admissionType: val })}
                      options={[
                        { value: "ELECTIVE", label: "Elective" },
                        { value: "URGENT", label: "Urgent" },
                        { value: "EMERGENCY", label: "Emergency" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Category</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.admissionCategory}
                      onChange={(val) => setForm({ ...form, admissionCategory: val })}
                      options={[
                        { value: "MEDICAL", label: "Medical" },
                        { value: "SURGICAL", label: "Surgical" },
                        { value: "MATERNITY", label: "Maternity" },
                        { value: "PEDIATRIC", label: "Pediatric" },
                        { value: "ICU", label: "ICU" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Department</label>
                    <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Attending Doctor</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.attendingDoctorId != null ? String(form.attendingDoctorId) : ""}
                      onChange={(val) => {
                        const doc = doctors.find((d) => String(d.id) === val);
                        setForm({
                          ...form,
                          attendingDoctorId: doc ? Number(doc.id) : null,
                          attendingDoctor: doc ? doc.name : "",
                          doctorSpecialty: doc?.department || form.department,
                        });
                      }}
                      placeholder="-- Select Attending Doctor --"
                      options={doctors.map((d) => ({
                        value: String(d.id),
                        label: `${d.name} (${d.department || d.specialty})`,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Ward / Room / Bed</label>
                    <div className="flex gap-1.5">
                      <input placeholder="Ward" className="w-1/2 border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} />
                      <input placeholder="Bed #" className="w-1/2 border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.bedNumber} onChange={(e) => setForm({ ...form, bedNumber: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Provisional Diagnosis</label>
                    <input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.provisionalDiagnosis} onChange={(e) => setForm({ ...form, provisionalDiagnosis: e.target.value })} />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold mb-1">Chief Complaint &amp; Admission Reason *</label>
                    <textarea rows={2} className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.chiefComplaint} onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })} />
                  </div>
                  {form.admissionType === "EMERGENCY" && (
                    <div className="sm:col-span-3 bg-red-50 border border-red-200 p-2.5 rounded-[2px] grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <ThemedSelect
                        value={form.arrivalMode}
                        onChange={(val) => setForm({ ...form, arrivalMode: val })}
                        options={["Walk-in", "Ambulance", "Private Vehicle"]}
                      />
                      <label className="inline-flex items-center gap-1.5 font-medium">
                        <input type="checkbox" checked={form.mlcCase} onChange={(e) => setForm({ ...form, mlcCase: e.target.checked })} />
                        <span>Medicolegal Case (MLC)</span>
                      </label>
                      <input placeholder="Police Intimation / Reference" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1 bg-white" value={form.policeReference} onChange={(e) => setForm({ ...form, policeReference: e.target.value })} />
                    </div>
                  )}
                </div>
              )}

              {step === 5 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div><label className="block font-semibold mb-1">Temp (°C/°F)</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.temp} onChange={(e) => setForm({ ...form, temp: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">BP (mmHg)</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.bp} onChange={(e) => setForm({ ...form, bp: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">Heart Rate (bpm)</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.hr} onChange={(e) => setForm({ ...form, hr: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">SpO2 (%)</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.spo2} onChange={(e) => setForm({ ...form, spo2: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">Height (cm)</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">Weight (kg)</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">Calculated BMI</label><div className="border border-[#E5E7EB] bg-slate-50 rounded-[2px] px-2 py-1.5 font-mono">{computedBmi}</div></div>
                  <div><label className="block font-semibold mb-1">Consciousness</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.consciousnessLevel} onChange={(e) => setForm({ ...form, consciousnessLevel: e.target.value })} /></div>
                  <div className="col-span-2 sm:col-span-4">
                    <label className="block font-semibold mb-1">Clinical Examination Notes</label>
                    <textarea rows={2} className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.clinicalExamNotes} onChange={(e) => setForm({ ...form, clinicalExamNotes: e.target.value })} />
                  </div>
                </div>
              )}

              {step === 6 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Payment Category</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.paymentCategory}
                      onChange={(val) => setForm({ ...form, paymentCategory: val })}
                      options={[
                        { value: "SELF_PAY", label: "Self-Pay" },
                        { value: "INSURANCE", label: "Private Insurance" },
                        { value: "GOVERNMENT_SCHEME", label: "Government Scheme" },
                        { value: "CORPORATE", label: "Corporate" },
                      ]}
                    />
                  </div>
                  <div><label className="block font-semibold mb-1">Insurance Provider</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.insuranceProvider} onChange={(e) => setForm({ ...form, insuranceProvider: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">Policy / Member ID</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5 font-mono" value={form.policyNumber} onChange={(e) => setForm({ ...form, policyNumber: e.target.value })} /></div>
                  <div>
                    <label className="block font-semibold mb-1">Govt Health Scheme</label>
                    <ThemedSelect
                      className="w-full"
                      value={form.govtSchemeName}
                      onChange={(val) => setForm({ ...form, govtSchemeName: val })}
                      options={[
                        { value: "", label: "None" },
                        { value: "PM_JAY", label: "Ayushman Bharat PM-JAY" },
                        { value: "MAHARASHTRA_MJPJAY", label: "Maharashtra MJPJAY" },
                        { value: "ESI", label: "ESI" },
                        { value: "CGHS", label: "CGHS" },
                      ]}
                    />
                  </div>
                  <div><label className="block font-semibold mb-1">Scheme Beneficiary ID</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5 font-mono" value={form.govtBeneficiaryId} onChange={(e) => setForm({ ...form, govtBeneficiaryId: e.target.value })} /></div>
                  <div><label className="block font-semibold mb-1">Deposit Amount (₹)</label><input className="w-full border border-[#D1D5DB] rounded-[2px] px-2 py-1.5 font-mono" value={form.depositAmount} onChange={(e) => setForm({ ...form, depositAmount: e.target.value })} /></div>
                  <div className="sm:col-span-3 border-t border-[#E5E7EB] pt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input placeholder="Financial Guarantor Name (Not Medical Authority)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.guarantorName} onChange={(e) => setForm({ ...form, guarantorName: e.target.value })} />
                    <input placeholder="Guarantor Relationship" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.guarantorRelation} onChange={(e) => setForm({ ...form, guarantorRelation: e.target.value })} />
                    <input placeholder="Guarantor Mobile" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.guarantorMobile} onChange={(e) => setForm({ ...form, guarantorMobile: e.target.value })} />
                  </div>
                </div>
              )}

              {step === 7 && (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-500">
                    Each consent is documented individually (General Admission Consent is never treated as blanket surgical consent).
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { k: "consentGeneralAdmission", label: "General Admission Consent" },
                      { k: "consentMedicalTreatment", label: "Consent for Medical Treatment" },
                      { k: "consentDiagnostics", label: "Consent for Diagnostic Procedures" },
                      { k: "consentSurgery", label: "Consent for Planned Surgery (If Applicable)" },
                      { k: "consentPrivacy", label: "Privacy Notice Acknowledgement" },
                      { k: "consentInsurance", label: "Insurance Claim Authorization" },
                      { k: "consentFinancial", label: "Financial Responsibility Declaration" },
                    ].map((c) => (
                      <label key={c.k} className="flex items-center gap-2 border border-[#E5E7EB] p-2 rounded-[2px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(form as any)[c.k]}
                          onChange={(e) => setForm({ ...form, [c.k]: e.target.checked })}
                        />
                        <span>{c.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {step === 8 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <ThemedSelect
                      className="w-full"
                      value={docDraft.documentCategory}
                      onChange={(val) => setDocDraft({ ...docDraft, documentCategory: val })}
                      options={[
                        { value: "IDENTITY", label: "Identity" },
                        { value: "INSURANCE", label: "Insurance / Scheme" },
                        { value: "MEDICAL_RECORD", label: "Medical Report" },
                        { value: "CONSENT", label: "Consent Scan" },
                      ]}
                    />
                    <input placeholder="Document Type (e.g. PASSPORT)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={docDraft.documentType} onChange={(e) => setDocDraft({ ...docDraft, documentType: e.target.value })} />
                    <input placeholder="Document Number" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5 font-mono" value={docDraft.documentNumber} onChange={(e) => setDocDraft({ ...docDraft, documentNumber: e.target.value })} />
                    <label className="px-3 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] text-center cursor-pointer font-medium">
                      + Attach File
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setPendingDocs((prev) => [...prev, { file: f, ...docDraft }]);
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="border border-[#E5E7EB] rounded-[2px] divide-y divide-[#E5E7EB]">
                    {pendingDocs.length === 0 ? (
                      <div className="p-4 text-center text-slate-500">No supporting documents queued yet.</div>
                    ) : (
                      pendingDocs.map((d, idx) => (
                        <div key={idx} className="p-2 flex items-center justify-between">
                          <span><strong>{d.documentCategory}</strong> ({d.documentType}) — {d.file.name}</span>
                          <button type="button" onClick={() => setPendingDocs((prev) => prev.filter((_, i) => i !== idx))} className="text-red-600 cursor-pointer bg-transparent border-none">Remove</button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {step === 9 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input placeholder="Mobility Assistance (Wheelchair/Stretcher)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.mobilityAssistance} onChange={(e) => setForm({ ...form, mobilityAssistance: e.target.value })} />
                  <input placeholder="Dietary Restrictions" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.dietaryRestrictions} onChange={(e) => setForm({ ...form, dietaryRestrictions: e.target.value })} />
                  <label className="inline-flex items-center gap-2 sm:col-span-2">
                    <input type="checkbox" checked={form.fallRisk} onChange={(e) => setForm({ ...form, fallRisk: e.target.checked })} />
                    <span>Fall Risk Precautions Required</span>
                  </label>
                  <textarea rows={2} placeholder="Personal Belongings Inventory (Clothes, Phone, Medical Devices)" className="sm:col-span-2 border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.belongingsList} onChange={(e) => setForm({ ...form, belongingsList: e.target.value })} />
                  <input placeholder="Valuables Deposited (Jewellery / Cash)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.valuablesDeposited} onChange={(e) => setForm({ ...form, valuablesDeposited: e.target.value })} />
                  <input placeholder="Belongings Received By (Staff Name)" className="border border-[#D1D5DB] rounded-[2px] px-2 py-1.5" value={form.belongingsReceivedBy} onChange={(e) => setForm({ ...form, belongingsReceivedBy: e.target.value })} />
                </div>
              )}

              {step === 10 && (
                <div className="space-y-3">
                  <div className="bg-[#F9FAFB] border border-[#D1D5DB] p-3 rounded-[2px] space-y-1">
                    <div className="font-bold text-slate-900">Admission Review Summary</div>
                    <div>Patient: <strong>{[form.firstName, form.middleName, form.lastName].filter(Boolean).join(" ") || "Unidentified"}</strong> ({form.gender}, {form.bloodGroup})</div>
                    <div>Contact: {form.primaryMobile || "Pending"} · Allergy Status: <strong>{form.allergyStatus}</strong></div>
                    <div>Admission: {form.admissionType} / {form.admissionCategory} · Ward: {form.ward} · Attending: {form.attendingDoctor || "On-Call"}</div>
                    <div>Queued Documents: {pendingDocs.length}</div>
                  </div>
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input type="checkbox" checked={form.confirmed} onChange={(e) => setForm({ ...form, confirmed: e.target.checked })} />
                    <span>I confirm this patient admission record is accurate and ready for clinical &amp; billing dispatch.</span>
                  </label>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {!isSuccess && (
          <div className="px-4 py-3 border-t border-[#D1D5DB] bg-[#F9FAFB] flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="px-3 py-1.5 border border-[#D1D5DB] bg-white rounded-[2px] disabled:opacity-40 cursor-pointer"
            >
              ← Previous
            </button>
            <div className="flex items-center gap-2">
              {step < 10 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(10, s + 1))}
                  className="px-4 py-1.5 bg-[#1D4ED8] text-white rounded-[2px] font-medium cursor-pointer"
                >
                  Next Section →
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting || !form.confirmed}
                  onClick={handleFinalSubmit}
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-[2px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? "Submitting Admission..." : "Confirm & Admit Patient"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

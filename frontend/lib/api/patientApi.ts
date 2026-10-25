import { API_BASE_URL } from "./config";
import { clinicalCache, cacheKeys } from "./cache";

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return headers;
}

export interface PatientDto {
  id: number;
  patientId?: string; // e.g. "PT-2026-0001"
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  gender: string;
  birthDate: string; // ISO date string, e.g. "1990-05-15"
  bloodGroup: string; // e.g. "A_POSITIVE", "O_NEGATIVE"
  userId?: number;

  // Inpatient Clinical Attributes
  contactNumber?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  admittingDiagnosis?: string;
  triageLevel?: string;
  attendingDoctorId?: number | null;
  attendingDoctorName?: string;
  departmentId?: number | null;
  departmentName?: string;
  wardNumber?: string;
  bedNumber?: string;
  admissionStatus?: 'ADMITTED' | 'PENDING' | 'DISCHARGED' | 'TRANSFERRED' | string;
  admissionDate?: string;
  expectedDischargeDate?: string;
  createdAt?: string;
}

export interface PatientListParams {
  page?: number;
  size?: number;
}

export function mapPatientResponseToDto(p: any): PatientDto {
  const rawId = p.id;
  const numId = typeof rawId === "number" ? rawId : parseInt(String(rawId), 10) || 1;
  const fullName = p.fullName || p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim() || `Patient #${numId}`;
  const parts = fullName.split(" ");
  const firstName = p.firstName || parts[0] || "Patient";
  const lastName = p.lastName || parts.slice(1).join(" ") || "";

  return {
    id: numId,
    patientId: p.patientId || `PT-2026-${numId}`,
    firstName,
    lastName,
    name: fullName,
    email: p.email || "",
    gender: p.gender || "Unspecified",
    birthDate: p.dateOfBirth || p.birthDate || "",
    bloodGroup: p.bloodGroup || p.bloodGroupType || "UNKNOWN",
    userId: p.userId,
    contactNumber: p.contactNumber || "",
    address: p.address || "",
    emergencyContactName: p.emergencyContactName || "",
    emergencyContactPhone: p.emergencyContactPhone || "",
    admittingDiagnosis: p.admittingDiagnosis || "",
    triageLevel: p.triageLevel || "Standard",
    attendingDoctorId: p.attendingDoctorId || null,
    attendingDoctorName: p.attendingDoctorName || "",
    departmentId: p.departmentId || null,
    departmentName: p.departmentName || "",
    wardNumber: p.wardNumber || "",
    bedNumber: p.bedNumber || "",
    admissionStatus: p.admissionStatus || "ADMITTED",
    admissionDate: p.admissionDate || "",
    expectedDischargeDate: p.expectedDischargeDate || "",
    createdAt: p.createdAt || "",
  };
}

export async function getPatients(params: PatientListParams = {}): Promise<PatientDto[]> {
  const page = params.page ?? 0;
  const size = params.size ?? 50;
  const results: PatientDto[] = [];
  const seenKeys = new Set<string>();

  // 1. Fetch admitted patients from Identity Service (/admin/patients)
  try {
    const adminUrl = `${API_BASE_URL}/admin/patients?page=${page}&size=${size}`;
    const res = await fetch(adminUrl, {
      method: "GET",
      headers: getAuthHeaders(),
    });

    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data && Array.isArray(data.content) ? data.content : []);
      for (const item of list) {
        const dto = mapPatientResponseToDto(item);
        const key = `${dto.id}-${dto.patientId}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          results.push(dto);
        }
      }
    }
  } catch (err) {
    console.warn("Could not fetch patients from admin endpoint:", err);
  }

  // 2. Fetch from Patient Service (/patients) if available
  try {
    const query = new URLSearchParams({
      page: String(page),
      size: String(size),
    });
    const patUrl = `${API_BASE_URL}/patients?${query.toString()}`;
    const res = await fetch(patUrl, {
      method: "GET",
      headers: getAuthHeaders(),
    });

    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      for (const item of list) {
        const dto = mapPatientResponseToDto(item);
        const key = `${dto.id}-${dto.patientId}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          results.push(dto);
        }
      }
    }
  } catch (err) {
    console.warn("Could not fetch patients from patient service:", err);
  }

  return results;
}

export async function getPatientById(id: number | string, forceRefresh = false): Promise<PatientDto> {
  const cacheKey = cacheKeys.patient(id);
  if (!forceRefresh) {
    const cached = clinicalCache.get<PatientDto>(cacheKey);
    if (cached) return cached;
  }

  // 1. First check /admin/patients/${id} (has full admission & doctor assignment details)
  try {
    const res = await fetch(`${API_BASE_URL}/admin/patients/${id}`, {
      method: "GET",
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      const dto = mapPatientResponseToDto(data);
      clinicalCache.set(cacheKey, dto);
      return dto;
    }
  } catch {
    // fallback
  }

  // 2. Second check /patients/${id}
  try {
    const res = await fetch(`${API_BASE_URL}/patients/${id}`, {
      method: "GET",
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      const dto = mapPatientResponseToDto(data);
      clinicalCache.set(cacheKey, dto);
      return dto;
    }
  } catch {
    // fallback
  }

  throw new Error(`Patient not found with ID: ${id}`);
}

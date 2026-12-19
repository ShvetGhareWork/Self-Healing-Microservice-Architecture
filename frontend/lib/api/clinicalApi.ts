import { API_BASE_URL } from "./config";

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

export interface AuthorDto {
  userId: number;
  staffId: string;
  role: string | null;
}

export interface EncounterDto {
  encounterId: string;
  patientId: number;
  externalReferences?: Record<string, unknown> | null;
  createdAt: string;
  createdBy: AuthorDto;
}

export interface ClinicalEntryDto {
  entryId: string;
  encounterId: string;
  patientId: number;
  type: string;
  content: Record<string, unknown> | unknown;
  author: AuthorDto;
  recordedAt: string;
  attestedAt?: string | null;
  correctionRootEntryId?: string | null;
  supersedesEntryId?: string | null;
  correctionReason?: string | null;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface CreateEncounterPayload {
  externalReferences?: Record<string, unknown>;
}

export interface CreateClinicalEntryPayload {
  type: string;
  content: Record<string, unknown>;
}

export interface CreateCorrectionPayload {
  expectedHeadEntryId: string;
  correctionReason: string;
  content: Record<string, unknown>;
}

export interface PrescriptionItemDto {
  prescriptionItemId?: string;
  itemNumber?: number;
  medicationDisplay: string;
  catalogCode?: string;
  doseValue: number;
  doseUnit: string;
  route: string;
  frequency?: string;
  duration?: string;
}

export interface PrescriptionPayload {
  items: PrescriptionItemDto[];
}

export interface ClinicalOrderPayload {
  orderKind?: "LAB" | "IMAGING" | "PROCEDURE";
  requestedItem: string;
  catalogCode?: string;
  priority?: "ROUTINE" | "URGENT" | "STAT";
  indication?: string;
  details?: Record<string, unknown> | null;
}

export interface DoctorFlagResponsePayload {
  flagEntryId?: string;
  entryType?: string;
  response: string;
  instructions?: string;
  plan?: string;
  notes?: string;
}

export interface DoctorConsultationWorkflowPayload {
  consultation?: {
    chiefComplaint: string;
    historyOfPresentIllness?: string;
    relevantHistory?: string;
  };
  findings?: {
    clinicalFindings: string;
    examinationNotes?: string;
  };
  diagnosis?: {
    diagnosis: string;
    clinicalReasoning?: string;
  };
  differential?: {
    diagnoses: string[];
    reasoning?: string;
  };
  treatmentPlan?: {
    plan: string;
    instructions?: string;
  };
  soapNote?: {
    subjective: string;
    objective?: string;
    assessment?: string;
    plan?: string;
  };
  followUp?: {
    instructions: string;
    followUpDate?: string;
    interval?: string;
    precautions?: string;
  };
}

export interface DoctorConsultationWorkflowResponseDto {
  encounterId: string;
  patientId: number;
  entries: ClinicalEntryDto[];
  recordedAt: string;
}

export function resolveNumericPatientId(patientId: number | string): number | string {
  if (typeof patientId === "number") return patientId;
  const num = parseInt(patientId, 10);
  if (!isNaN(num) && String(num) === patientId) return num;
  const parts = patientId.split("-");
  const lastPart = parts[parts.length - 1];
  const parsedLast = parseInt(lastPart, 10);
  if (!isNaN(parsedLast)) return parsedLast;
  return patientId;
}

export async function getPatientEncounters(
  patientId: number | string,
  page = 0,
  size = 20
): Promise<PageResponse<EncounterDto>> {
  const numericId = resolveNumericPatientId(patientId);
  const query = new URLSearchParams({ page: String(page), size: String(size) });
  const url = `${API_BASE_URL}/clinical/v1/patients/${numericId}/encounters?${query.toString()}`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/clinical/login?error=session-expired";
    }
    throw new Error("Session expired. Please sign in again.");
  }

  if (!response.ok) {
    let msg = `Failed to fetch patient encounters (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function createEncounter(
  patientId: number | string,
  payload: CreateEncounterPayload = {}
): Promise<EncounterDto> {
  const numericId = resolveNumericPatientId(patientId);
  const url = `${API_BASE_URL}/clinical/v1/patients/${numericId}/encounters`;

  const response = await fetch(url, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/clinical/login?error=session-expired";
    }
    throw new Error("Session expired. Please sign in again.");
  }

  if (!response.ok) {
    let msg = `Failed to create encounter (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function getEncounter(encounterId: string): Promise<EncounterDto> {
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    let msg = `Failed to fetch encounter (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function getEncounterTimeline(
  encounterId: string,
  page = 0,
  size = 50
): Promise<PageResponse<ClinicalEntryDto>> {
  const query = new URLSearchParams({ page: String(page), size: String(size) });
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}/entries?${query.toString()}`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    let msg = `Failed to fetch encounter timeline (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function createClinicalEntry(
  encounterId: string,
  payload: CreateClinicalEntryPayload
): Promise<ClinicalEntryDto> {
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}/entries`;

  const response = await fetch(url, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let msg = `Failed to create clinical entry (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function createCorrection(
  rootEntryId: string,
  payload: CreateCorrectionPayload
): Promise<ClinicalEntryDto> {
  const url = `${API_BASE_URL}/clinical/v1/entries/${rootEntryId}/corrections`;

  const response = await fetch(url, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let msg = `Failed to append correction (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function getEncounterFlags(encounterId: string): Promise<ClinicalEntryDto[]> {
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}/flags`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    let msg = `Failed to fetch encounter flags (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function respondToFlag(
  encounterId: string,
  flagEntryId: string,
  payload: DoctorFlagResponsePayload
): Promise<ClinicalEntryDto> {
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}/flags/${flagEntryId}/response`;

  const response = await fetch(url, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let msg = `Failed to respond to flag (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function getFlagResponses(
  encounterId: string,
  flagEntryId: string
): Promise<ClinicalEntryDto[]> {
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}/flags/${flagEntryId}/responses`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    let msg = `Failed to fetch flag responses (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function executeConsultationWorkflow(
  encounterId: string,
  payload: DoctorConsultationWorkflowPayload
): Promise<DoctorConsultationWorkflowResponseDto> {
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}/consultation-workflow`;

  const response = await fetch(url, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/clinical/login?error=session-expired";
    }
    throw new Error("Session expired. Please sign in again.");
  }

  if (response.status === 403) {
    throw new Error("Access forbidden. Only clinicians with the DOCTOR role may record an initial consultation.");
  }

  if (!response.ok) {
    let msg = `Failed to record consultation workflow (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export interface VitalsMeasurementPayload {
  measurementType: string;
  numericValue: number;
  unit: string;
  observedAt?: string;
}

export interface MedicationAdministrationPayload {
  medicationDisplay: string;
  doseValue: number;
  doseUnit: string;
  route: string;
  administeredAt?: string;
  prescriptionItemId?: string;
}

export interface FluidIoPayload {
  category: string;
  amount: number;
  unit: string;
  recordedAt?: string;
  notes?: string;
}

export interface IncidentPayload {
  incidentType: string;
  description: string;
  occurredAt?: string;
  severity?: string;
}

export interface HandoverPayload {
  summary: string;
  concerns?: string;
  pendingActions?: string;
}

export interface FlagForDoctorPayload {
  message: string;
  priority?: "ROUTINE" | "URGENT" | "STAT" | string;
  referencedEntryId?: string;
}

export interface NurseWorkflowRequestPayload {
  vitals?: {
    measurements: VitalsMeasurementPayload[];
  };
  medicationAdministration?: MedicationAdministrationPayload;
  nursingNote?: {
    note: string;
  };
  fluidIo?: FluidIoPayload;
  incident?: IncidentPayload;
  handover?: HandoverPayload;
  flagForDoctor?: FlagForDoctorPayload;
}

export interface NurseWorkflowResponseDto {
  encounterId: string;
  patientId: number;
  entries: ClinicalEntryDto[];
  recordedAt: string;
}

export async function executeNursingWorkflow(
  encounterId: string,
  payload: NurseWorkflowRequestPayload
): Promise<NurseWorkflowResponseDto> {
  const url = `${API_BASE_URL}/clinical/v1/encounters/${encounterId}/nursing-workflow`;

  const response = await fetch(url, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/clinical/login?error=session-expired";
    }
    throw new Error("Session expired. Please sign in again.");
  }

  if (response.status === 403) {
    throw new Error("Access forbidden. Only clinicians with the NURSE role may record nursing workflow activities.");
  }

  if (!response.ok) {
    let msg = `Failed to record nursing workflow (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export interface MedicineSearchResult {
  medicineId: number;
  name: string;
  price?: number;
  isDiscontinued: boolean;
  manufacturerName?: string;
  type?: string;
  packSizeLabel?: string;
  shortComposition1?: string;
  shortComposition2?: string;
  therapeuticClass?: string;
  actionClass?: string;
  habitForming: boolean;
}

export interface MedicineDetail extends MedicineSearchResult {
  substitutes: string[];
  sideEffects?: string;
  uses: string[];
  chemicalClass?: string;
}

export async function searchMedicines(
  query: string,
  limit: number = 20
): Promise<MedicineSearchResult[]> {
  if (!query || query.trim().length < 2) {
    return [];
  }

  const url = `${API_BASE_URL}/clinical/v1/medicines?q=${encodeURIComponent(query.trim())}&limit=${limit}`;
  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    let msg = `Failed to search medicines (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}




export async function getMedicineById(medicineId: number): Promise<MedicineDetail> {
  const url = `${API_BASE_URL}/clinical/v1/medicines/${medicineId}`;
  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    let msg = `Failed to get medicine details (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}

export type DiagnosticOrderStatus =
  | "ORDERED"
  | "COLLECTED"
  | "REJECTED"
  | "RESULT_PENDING_REVIEW"
  | "VERIFIED";

export interface DiagnosticWorklistItemDto {
  orderEntryId: string;
  encounterId: string;
  patientId: number | null;
  orderType: string;
  orderKind: "LAB" | "IMAGING" | "PROCEDURE";
  requestedItem: string;
  catalogCode?: string | null;
  priority: "ROUTINE" | "URGENT" | "STAT" | string;
  indication?: string | null;
  status: DiagnosticOrderStatus;
  orderedAt: string;
  orderedBy: AuthorDto;
  specimenEntry?: ClinicalEntryDto | null;
  resultEntry?: ClinicalEntryDto | null;
  pathologyReportEntry?: ClinicalEntryDto | null;
  orderDetails?: Record<string, unknown> | null;
  documentId?: string | null;
  documentFileName?: string | null;
}

export interface DiagnosticPdfUploadResponse {
  documentId: string;
  orderEntryId: string;
  fileName: string;
  fileSize: number;
  extractionSource: string;
  clinicalSummary: string;
  impression: string;
  analytes: Array<{
    parameter: string;
    value: string;
    unit: string;
    referenceRange: string;
    flag: "NORMAL" | "LOW" | "HIGH" | "CRITICAL";
  }>;
}

export async function uploadDiagnosticPdf(
  orderEntryId: string,
  file: File
): Promise<DiagnosticPdfUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const headers: Record<string, string> = {};
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const response = await fetch(
    `${API_BASE_URL}/clinical/v1/diagnostics/orders/${orderEntryId}/document`,
    {
      method: "POST",
      headers,
      body: formData,
    }
  );

  if (!response.ok) {
    let msg = `Failed to upload diagnostic PDF (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}

export async function fetchDiagnosticPdfBlobUrl(documentId: string): Promise<string> {
  const headers: Record<string, string> = {};
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const response = await fetch(
    `${API_BASE_URL}/clinical/v1/diagnostics/documents/${documentId}`,
    {
      method: "GET",
      headers,
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to load PDF document (${response.status})`);
  }

  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export interface PatientPortalSummaryDto {
  patientId: number;
  encounters: Array<{
    encounterId: string;
    createdAt: string;
    reason?: string | null;
  }>;
  verifiedDiagnostics: Array<{
    orderEntryId: string;
    encounterId: string;
    requestedItem: string;
    orderKind: string;
    priority: string;
    orderedAt: string;
    verifiedAt?: string | null;
    verifiedByStaffId?: string | null;
    clinicalSummary?: string | null;
    impression?: string | null;
    hasCriticalValue: boolean;
    results: Array<{
      parameter: string;
      value: string;
      unit: string;
      referenceRange: string;
      flag: string;
    }>;
    documentId?: string | null;
    documentFileName?: string | null;
  }>;
  prescriptions: Array<{
    entryId: string;
    prescribedAt: string;
    prescribedByStaffId?: string | null;
    medicationDisplay: string;
    doseValue: number | string;
    doseUnit: string;
    route: string;
    frequency?: string | null;
    duration?: string | null;
  }>;
  latestVitals?: {
    recordedAt: string;
    recordedByStaffId?: string | null;
    vitals: Record<string, unknown>;
  } | null;
  diagnosesAndDischarge: Array<{
    entryId: string;
    type: string;
    recordedAt: string;
    authorStaffId?: string | null;
    content: Record<string, unknown>;
  }>;
}

export async function getPatientPortalSummary(
  patientId: number | string
): Promise<PatientPortalSummaryDto> {
  const response = await fetch(
    `${API_BASE_URL}/clinical/v1/patients/${patientId}/portal-summary`,
    {
      method: "GET",
      headers: getAuthHeaders(),
    }
  );

  if (!response.ok) {
    let msg = `Failed to load patient portal summary (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}

export async function getDiagnosticWorklist(filters?: {
  orderKind?: string;
  status?: string;
  priority?: string;
}): Promise<DiagnosticWorklistItemDto[]> {
  const params = new URLSearchParams();
  if (filters?.orderKind) params.set("orderKind", filters.orderKind);
  if (filters?.status) params.set("status", filters.status);
  if (filters?.priority) params.set("priority", filters.priority);
  const qs = params.toString();
  const url = `${API_BASE_URL}/clinical/v1/diagnostics/worklist${qs ? `?${qs}` : ""}`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    let msg = `Failed to load diagnostics worklist (${response.status})`;
    try {
      const data = await response.json();
      msg = data.message || data.error || msg;
    } catch {}
    throw new Error(msg);
  }

  return response.json();
}







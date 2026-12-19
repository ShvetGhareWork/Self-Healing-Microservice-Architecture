import { apiClient, getApiBaseUrl } from './client';

export interface VerifiedDiagnosticReport {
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
}

export interface PatientPrescriptionItem {
  entryId: string;
  prescribedAt: string;
  prescribedByStaffId?: string | null;
  medicationDisplay: string;
  doseValue: number | string;
  doseUnit: string;
  route: string;
  frequency?: string | null;
  duration?: string | null;
}

export interface PatientPortalSummary {
  patientId: number;
  encounters: Array<{
    encounterId: string;
    createdAt: string;
    reason?: string | null;
  }>;
  verifiedDiagnostics: VerifiedDiagnosticReport[];
  prescriptions: PatientPrescriptionItem[];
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

export async function getPatientPortalSummary(patientId: number): Promise<PatientPortalSummary> {
  return apiClient<PatientPortalSummary>(`/clinical/v1/patients/${patientId}/portal-summary`, {
    method: 'GET',
  });
}

export function getDiagnosticPdfUrl(documentId: string): string {
  return `${getApiBaseUrl()}/clinical/v1/diagnostics/documents/${documentId}`;
}

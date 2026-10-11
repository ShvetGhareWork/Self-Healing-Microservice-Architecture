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

export interface PatientDto {
  id: number;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  gender: string;
  birthDate: string; // ISO date string, e.g. "1990-05-15"
  bloodGroup: string; // e.g. "A_POSITIVE", "O_NEGATIVE"
  userId?: number;
}

export interface PatientListParams {
  page?: number;
  size?: number;
}

export async function getPatients(params: PatientListParams = {}): Promise<PatientDto[]> {
  const page = params.page ?? 0;
  const size = params.size ?? 10;
  const query = new URLSearchParams({
    page: String(page),
    size: String(size),
  });

  const url = `${API_BASE_URL}/patients?${query.toString()}`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/clinical/login?error=session-expired";
    }
    throw new Error("Clinical session expired. Please sign in again.");
  }

  if (response.status === 403) {
    throw new Error("Access forbidden. Your clinician role is not authorized to read patient records.");
  }

  if (!response.ok) {
    let errorMessage = `Failed to fetch patients (${response.status})`;
    try {
      const data = await response.json();
      errorMessage = data.message || data.error || errorMessage;
    } catch {
      // response was not JSON
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

export async function getPatientById(id: number | string): Promise<PatientDto> {
  const url = `${API_BASE_URL}/patients/${id}`;

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/clinical/login?error=session-expired";
    }
    throw new Error("Clinical session expired. Please sign in again.");
  }

  if (response.status === 404) {
    throw new Error(`Patient not found with ID: ${id}`);
  }

  if (!response.ok) {
    let errorMessage = `Failed to fetch patient (${response.status})`;
    try {
      const data = await response.json();
      errorMessage = data.message || data.error || errorMessage;
    } catch {
      // non-JSON
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

import { apiClient } from './client';
import { Patient } from '../types/patient';

export async function getMyProfile(): Promise<Patient> {
  return apiClient<Patient>('/patients/me', {
    method: 'GET',
  });
}

export async function getPatientById(id: number): Promise<Patient> {
  return apiClient<Patient>(`/patients/${id}`, {
    method: 'GET',
  });
}


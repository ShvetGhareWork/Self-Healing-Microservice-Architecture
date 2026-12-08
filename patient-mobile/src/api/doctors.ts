import { apiClient } from './client';
import { Doctor } from '../types/doctor';

export async function getDoctors(): Promise<Doctor[]> {
  return apiClient<Doctor[]>('/doctors', {
    method: 'GET',
  });
}

export async function getDoctorById(id: number): Promise<Doctor> {
  return apiClient<Doctor>(`/doctors/${id}`, {
    method: 'GET',
  });
}


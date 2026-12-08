import { apiClient } from './client';
import { Appointment, CreateAppointmentRequest } from '../types/appointment';

export async function getMyAppointments(patientId: number): Promise<Appointment[]> {
  return apiClient<Appointment[]>(`/appointments/patient/${patientId}`, {
    method: 'GET',
  });
}

export async function createAppointment(data: CreateAppointmentRequest): Promise<Appointment> {
  return apiClient<Appointment>('/appointments', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
}


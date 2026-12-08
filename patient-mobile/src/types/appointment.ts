import { Patient } from './patient';
import { Doctor } from './doctor';

export interface Appointment {
  id: number;
  appointmentTime: string;
  reason?: string;
  patientId: number;
  doctorId: number;
  patient?: Patient;
  doctor?: Doctor;
}

export interface CreateAppointmentRequest {
  doctorId: number;
  patientId: number;
  appointmentTime: string;
  reason?: string;
}

export type AppointmentStatus = 'Upcoming' | 'Past';


import { apiClient } from './client';
import { Department } from '../types/department';

export async function getDepartments(): Promise<Department[]> {
  return apiClient<Department[]>('/departments', {
    method: 'GET',
  });
}


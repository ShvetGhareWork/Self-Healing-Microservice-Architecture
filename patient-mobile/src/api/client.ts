import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { AppError } from '../types/api';

const TOKEN_KEY = 'medicore_patient_jwt';
const PATIENT_ID_KEY = 'medicore_patient_id';

let onUnauthorizedCallback: (() => void) | null = null;

export function registerUnauthorizedHandler(callback: () => void) {
  onUnauthorizedCallback = callback;
}

export function getApiBaseUrl(): string {
  const extra = Constants.expoConfig?.extra;
  const configured = extra?.apiBaseUrl || process.env.EXPO_PUBLIC_API_BASE_URL;
  if (configured && typeof configured === 'string') {
    return configured.replace(/\/+$/, '');
  }
  return 'http://10.0.2.2:8080';
}

export async function getStoredToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function storeToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function removeStoredToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {}
}

export async function getStoredPatientId(): Promise<number | null> {
  try {
    const val = await SecureStore.getItemAsync(PATIENT_ID_KEY);
    return val ? parseInt(val, 10) : null;
  } catch {
    return null;
  }
}

export async function storePatientId(id: number): Promise<void> {
  await SecureStore.setItemAsync(PATIENT_ID_KEY, id.toString());
}

export async function removeStoredPatientId(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(PATIENT_ID_KEY);
  } catch {}
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  skipAuth?: boolean;
}

export async function apiClient<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${path}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (!options.skipAuth) {
    const token = await getStoredToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const timeoutMs = options.timeoutMs ?? 10000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (error: any) {
    clearTimeout(timer);
    if (error?.name === 'AbortError') {
      throw new AppError('TIMEOUT', 'Request timed out. The server took too long to respond.');
    }
    throw new AppError(
      'NO_NETWORK',
      'Cannot connect to hospital server. Please check your network connection and server IP.'
    );
  } finally {
    clearTimeout(timer);
  }

  // Parse response body safely
  const responseText = await response.text();
  let data: any = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }
  }

  if (response.ok) {
    return data as T;
  }

  // Map known backend status codes and error responses
  const status = response.status;

  if (status === 401) {
    if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    const message = typeof data === 'object' && data?.message
      ? data.message
      : 'Invalid credentials or session expired. Please sign in again.';
    throw new AppError('WRONG_CREDENTIALS', message, 401, data);
  }

  if (status === 423) {
    throw new AppError(
      'ACCOUNT_LOCKED',
      data?.message || 'Account is temporarily locked due to failed attempts. Please try again later.',
      423,
      data
    );
  }

  if (status === 503) {
    // Resilience4j CircuitBreaker fallback response
    const msg = data?.message || 'Hospital services are temporarily experiencing downtime. Please retry in a moment.';
    throw new AppError('SERVICE_UNAVAILABLE', msg, 503, data);
  }

  if (status >= 500) {
    throw new AppError(
      'SERVICE_UNAVAILABLE',
      'Server error. The service is temporarily unavailable. Please retry.',
      status,
      data
    );
  }

  if (status === 400) {
    const msg = data?.message || 'Request invalid. Please check your input.';
    throw new AppError('VALIDATION_ERROR', msg, 400, data);
  }

  throw new AppError(
    'UNKNOWN_ERROR',
    data?.message || `Request failed with status ${status}.`,
    status,
    data
  );
}


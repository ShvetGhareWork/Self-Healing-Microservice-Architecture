import { apiClient, storeToken, removeStoredToken } from './client';
import { LoginRequest, LoginResponse } from '../types/auth';
import { AppError } from '../types/api';

export async function loginApi(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await apiClient<LoginResponse>('/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username: credentials.username.trim(),
      password: credentials.password,
    }),
    skipAuth: true,
  });

  if (response.mfaRequired) {
    throw new AppError(
      'MFA_NOT_SUPPORTED',
      'Two-Factor Authentication (MFA) is enabled on this account. Mobile v1 does not support MFA; please sign in via the MediCore web portal.',
      200
    );
  }

  if (!response.jwt) {
    throw new AppError('UNKNOWN_ERROR', 'Login failed: Authentication token was not returned.');
  }

  await storeToken(response.jwt);
  return response;
}

export async function logoutApi(): Promise<void> {
  await removeStoredToken();
}


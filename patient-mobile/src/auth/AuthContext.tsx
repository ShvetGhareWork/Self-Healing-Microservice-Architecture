import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AuthContextType, LoginRequest, LoginResponse } from '../types/auth';
import { loginApi, logoutApi } from '../api/auth';
import {
  getStoredToken,
  storeToken,
  removeStoredToken,
  getStoredPatientId,
  storePatientId,
  removeStoredPatientId,
  registerUnauthorizedHandler,
} from '../api/client';
import { getMyProfile } from '../api/patient';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to decode JWT payload safely without extra libraries
function decodeJwt(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenValid(token: string): boolean {
  const payload = decodeJwt(token);
  if (!payload || !payload.exp) return false;
  const currentTime = Math.floor(Date.now() / 1000);
  return payload.exp > currentTime;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<LoginResponse | null>(null);
  const [patientId, setPatientId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const logout = useCallback(async () => {
    try {
      await logoutApi();
      await removeStoredPatientId();
    } catch {
    } finally {
      setToken(null);
      setUser(null);
      setPatientId(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const patient = await getMyProfile();
      if (patient && patient.id) {
        setPatientId(patient.id);
        await storePatientId(patient.id);
      }
    } catch (err) {
      console.warn('Could not auto-fetch patient profile:', err);
    }
  }, []);

  // Initialize auth state from SecureStore on startup
  useEffect(() => {
    async function initAuth() {
      try {
        const storedToken = await getStoredToken();
        if (storedToken && isTokenValid(storedToken)) {
          setToken(storedToken);
          const payload = decodeJwt(storedToken);
          if (payload) {
            setUser({
              jwt: storedToken,
              id: payload.userId ? parseInt(payload.userId, 10) : 0,
              fullName: payload.fullName || payload.sub || 'Patient',
              email: payload.email || '',
              username: payload.sub || '',
              staffId: payload.staffId || '',
              roles: payload.roles || ['PATIENT'],
              mfaRequired: false,
              tempToken: null,
            });
          }

          // Restore patient ID if stored, otherwise fetch it
          const savedPatientId = await getStoredPatientId();
          if (savedPatientId) {
            setPatientId(savedPatientId);
          } else {
            const patient = await getMyProfile();
            if (patient && patient.id) {
              setPatientId(patient.id);
              await storePatientId(patient.id);
            }
          }
        } else if (storedToken) {
          // Token expired
          await removeStoredToken();
          await removeStoredPatientId();
        }
      } catch (err) {
        console.warn('Auth restoration error:', err);
      } finally {
        setIsLoading(false);
      }
    }

    initAuth();
    registerUnauthorizedHandler(() => {
      logout();
    });
  }, [logout]);

  const login = async (credentials: LoginRequest) => {
    setIsLoading(true);
    try {
      const res = await loginApi(credentials);
      setToken(res.jwt);
      setUser(res);

      // Now fetch the caller's patient profile using the new /patients/me endpoint
      try {
        const patient = await getMyProfile();
        if (patient && patient.id) {
          setPatientId(patient.id);
          await storePatientId(patient.id);
        }
      } catch (err) {
        console.warn('Profile fetch warning after login:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        patientId,
        isLoading,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}


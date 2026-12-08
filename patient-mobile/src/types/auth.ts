export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  jwt: string;
  id: number;
  fullName: string;
  email: string;
  username: string;
  staffId: string;
  roles: string[];
  mfaRequired: boolean;
  tempToken: string | null;
}

export interface AuthContextType {
  token: string | null;
  user: LoginResponse | null;
  patientId: number | null;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}


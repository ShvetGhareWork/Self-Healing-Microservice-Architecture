export type ApiErrorKind =
  | 'WRONG_CREDENTIALS'
  | 'ACCOUNT_LOCKED'
  | 'MFA_NOT_SUPPORTED'
  | 'SESSION_EXPIRED'
  | 'SERVICE_UNAVAILABLE'
  | 'NO_NETWORK'
  | 'TIMEOUT'
  | 'VALIDATION_ERROR'
  | 'UNKNOWN_ERROR';

export class AppError extends Error {
  public kind: ApiErrorKind;
  public statusCode?: number;
  public details?: any;

  constructor(kind: ApiErrorKind, message: string, statusCode?: number, details?: any) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.statusCode = statusCode;
    this.details = details;
  }
}


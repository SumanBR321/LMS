import { ApiError, apiClient } from './api-client';

function post(path: string, body: object): Promise<{ message: string }> {
  // These endpoints work without a session, so a 401 must not trigger a token refresh.
  return apiClient(path, { method: 'POST', body: JSON.stringify(body), skipAuthRefresh: true });
}

export const registerAccount = (input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}) => post('/auth/register', input);

export const resendVerification = (email: string) => post('/auth/resend-verification', { email });
export const requestPasswordReset = (email: string) => post('/auth/forgot-password', { email });
export const verifyEmail = (token: string) => post('/auth/verify-email', { token });
export const resetPassword = (token: string, password: string) =>
  post('/auth/reset-password', { token, password });

export const isInvalidLink = (err: unknown) =>
  err instanceof ApiError && (err.code === 'INVALID_TOKEN' || err.code === 'VALIDATION_ERROR');

export function authErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'RATE_LIMITED') return 'Too many attempts. Please wait a few minutes and try again.';
    if (err.code === 'VALIDATION_ERROR') return 'Please check the details you entered and try again.';
    if (err.status < 500) return err.message;
  }
  return 'We could not reach the server. Please try again in a moment.';
}

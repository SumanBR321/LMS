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

export interface SessionUser {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: 'learner' | 'admin' | 'instructor' | 'finance';
  status: 'pending' | 'active' | 'suspended';
  emailVerifiedAt: string | null;
  mustChangePassword: boolean;
  announcementEmails: boolean;
  sessionEmails: boolean;
  deletionRequestedAt: string | null;
  twoFactorEnabled: boolean;
  /** True for an administrator who must set it up before doing anything else. */
  twoFactorSetupRequired: boolean;
}

export interface DeviceSession {
  id: string;
  userAgent: string | null;
  ip: string | null;
  lastActiveAt: string;
  current: boolean;
}

type LoginUser = Pick<SessionUser, 'role' | 'mustChangePassword'>;

/** `code` is needed once the API answers TWO_FACTOR_REQUIRED. */
export const logIn = (email: string, password: string, code?: string) =>
  apiClient<{ user: LoginUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, code }),
    skipAuthRefresh: true,
  }).then((res) => res.user);

export const logOut = () => apiClient<void>('/auth/logout', { method: 'POST' });

export const fetchCurrentUser = () =>
  apiClient<{ user: SessionUser }>('/auth/me').then((res) => res.user);

export const changePassword = (currentPassword: string, newPassword: string) =>
  apiClient<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

export const startTwoFactor = (password: string) =>
  apiClient<{ secret: string; url: string }>('/auth/two-factor/setup', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
export const enableTwoFactor = (code: string) =>
  apiClient<{ recoveryCodes: string[] }>('/auth/two-factor/enable', {
    method: 'POST',
    body: JSON.stringify({ code }),
  }).then((res) => res.recoveryCodes);
export const disableTwoFactor = (password: string, code: string) =>
  apiClient<void>('/auth/two-factor/disable', {
    method: 'POST',
    body: JSON.stringify({ password, code }),
  });

export const updateProfile = (input: { fullName: string; phone: string }) =>
  apiClient<{ user: Pick<SessionUser, 'fullName' | 'phone'> }>('/me/profile', {
    method: 'PUT',
    body: JSON.stringify(input),
  }).then((res) => res.user);

export type EmailPreferences = Pick<SessionUser, 'announcementEmails' | 'sessionEmails'>;
export const savePreferences = (change: Partial<EmailPreferences>) =>
  apiClient<{ user: EmailPreferences }>('/me/preferences', {
    method: 'PUT',
    body: JSON.stringify(change),
  }).then((res) => res.user);

export const requestDeletion = (password: string) =>
  apiClient<{ user: Pick<SessionUser, 'deletionRequestedAt'> }>('/me/deletion-request', {
    method: 'POST',
    body: JSON.stringify({ password }),
  }).then((res) => res.user);
export const cancelDeletion = () => apiClient<void>('/me/deletion-request', { method: 'DELETE' });

export const fetchSessions = () =>
  apiClient<{ sessions: DeviceSession[] }>('/me/sessions').then((res) => res.sessions);
export const revokeSession = (id: string) =>
  apiClient<void>(`/me/sessions/${id}`, { method: 'DELETE' });
export const revokeOtherSessions = () => apiClient<void>('/me/sessions', { method: 'DELETE' });

/** Where a user lands after login when no particular page was requested. */
export const homePathFor = (user: Pick<SessionUser, 'role'>) =>
  user.role === 'admin' ? '/admin' : '/dashboard';

export const isInvalidLink = (err: unknown) =>
  err instanceof ApiError && (err.code === 'INVALID_TOKEN' || err.code === 'VALIDATION_ERROR');

export function authErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'LOGIN_LOCKED') return err.message;
    if (err.code === 'RATE_LIMITED') return 'Too many attempts. Please wait a few minutes and try again.';
    if (err.code === 'VALIDATION_ERROR') return 'Please check the details you entered and try again.';
    if (err.status < 500) return err.message;
  }
  return 'We could not reach the server. Please try again in a moment.';
}

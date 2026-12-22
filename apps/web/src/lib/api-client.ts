export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
    this.requestId = payload.requestId;
  }
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

function getCookieValue(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : undefined;
}

/** The refresh token itself is HttpOnly; this readable cookie lives exactly as long as it does. */
export function hasSessionCookie(): boolean {
  return getCookieValue('csrf_token') !== undefined;
}

let refreshPromise: Promise<boolean> | null = null;

async function requestRefresh(): Promise<boolean> {
  const before = getCookieValue('csrf_token');
  const refresh = async () => {
    // Each refresh replaces this cookie. If it changed while waiting, another tab already refreshed.
    if (getCookieValue('csrf_token') !== before) return true;
    const res = await fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' });
    return res.ok;
  };
  // One tab at a time: the API treats a second use of the same refresh token as theft and signs out.
  return navigator.locks ? navigator.locks.request('jaskron-session-refresh', refresh) : refresh();
}

function refreshSession(): Promise<boolean> {
  refreshPromise ??= requestRefresh()
    .catch(() => false)
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

export async function apiClient<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh = false, headers: customHeaders, ...rest } = options;
  const method = (rest.method ?? 'GET').toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);

  const headers = new Headers(customHeaders);
  if (!headers.has('Content-Type') && rest.body && !(rest.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (isMutating) {
    const csrfToken = getCookieValue('csrf_token');
    if (csrfToken) headers.set('X-CSRF-Token', csrfToken);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    method,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return apiClient<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  if (!response.ok) {
    let errorPayload: ApiErrorPayload = {
      code: 'HTTP_ERROR',
      message: `Request failed with status ${response.status}`,
    };
    try {
      const json = (await response.json()) as { error?: ApiErrorPayload };
      if (json?.error) errorPayload = json.error;
    } catch {
      // Non-JSON error body; keep fallback payload
    }
    throw new ApiError(response.status, errorPayload);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

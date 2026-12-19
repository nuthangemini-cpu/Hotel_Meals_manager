export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^|;\\s*)(${name})=([^;]*)`));
  return match ? decodeURIComponent(match[3]) : null;
}

let csrfPromise: Promise<void> | null = null;
let cachedCsrfToken: string | null = null;

export async function ensureCsrfCookie(): Promise<void> {
  if (getCookie('csrftoken')) {
    cachedCsrfToken = getCookie('csrftoken');
    return;
  }
  if (!csrfPromise) {
    csrfPromise = fetch(`${API_BASE_URL}/auth/csrf/`, {
      method: 'GET',
      credentials: 'include',
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as { csrfToken?: string } | null;
        if (data?.csrfToken) {
          cachedCsrfToken = data.csrfToken;
        }
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  await csrfPromise;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  isFormData?: boolean;
};

let onUnauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorizedHandler = fn;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method || 'GET';
  const needsCsrf = method !== 'GET';

  if (needsCsrf) {
    await ensureCsrfCookie();
  }

  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };

  if (!options.isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (needsCsrf) {
    const token = getCookie('csrftoken') || cachedCsrfToken;
    if (token) {
      headers['X-CSRFToken'] = token;
    }
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers,
      signal: controller.signal,
      body:
        options.body === undefined
          ? undefined
          : options.isFormData
            ? (options.body as BodyInit)
            : JSON.stringify(options.body),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please check your backend connection.', 408);
    }
    throw new ApiError('Unable to reach the backend server. Ensure Django is running.', 0);
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  let payload: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await res.json().catch(() => null);
  } else {
    payload = await res.text().catch(() => null);
  }

  if (!res.ok) {
    if (res.status === 401 && onUnauthorizedHandler && !path.startsWith('/auth/')) {
      onUnauthorizedHandler();
    }
    const errObj = (payload && typeof payload === 'object' ? payload : {}) as {
      message?: string;
      detail?: string;
      details?: unknown;
    };
    const msg = errObj.message || errObj.detail || `Request failed with status ${res.status}`;
    throw new ApiError(msg, res.status, errObj.details ?? payload);
  }

  return payload as T;
}

export function unwrapList<T>(data: T[] | { results: T[] }): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

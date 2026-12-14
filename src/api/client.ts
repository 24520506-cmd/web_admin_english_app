const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const ACCESS = 'english_admin_access';
const REFRESH = 'english_admin_refresh';

export type SessionUser = { user_id: string; username: string; role: string; profile?: { display_name?: string } };
export const sessionStore = {
  access: () => sessionStorage.getItem(ACCESS),
  refresh: () => sessionStorage.getItem(REFRESH),
  save: (access: string, refresh: string) => { sessionStorage.setItem(ACCESS, access); sessionStorage.setItem(REFRESH, refresh); },
  clear: () => { sessionStorage.removeItem(ACCESS); sessionStorage.removeItem(REFRESH); },
};

async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers);
  const token = sessionStore.access();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body != null && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}/api/v1${path}`, { ...options, headers });
  if (response.status === 401 && retry && sessionStore.refresh() && path !== '/auth/refresh') {
    try {
      const refreshed = await request<{ access_token: string; refresh_token: string }>('/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh_token: sessionStore.refresh() }) }, false);
      sessionStore.save(refreshed.access_token, refreshed.refresh_token);
      return request<T>(path, options, false);
    } catch { sessionStore.clear(); }
  }
  if (!response.ok) {
    let message = `Lỗi ${response.status}: ${response.statusText}`;
    try { const data = await response.json(); message = data.message || data.error?.message || data.error || message; if (data.error?.fields?.length) message += `\n${data.error.fields.map((field: any) => typeof field === 'string' ? field : field.message || field.field || JSON.stringify(field)).join('\n')}`; } catch { /* response has no JSON body */ }
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
  }
  if (response.status === 204) return undefined as T;
  const type = response.headers.get('content-type') || '';
  if (type.includes('audio/')) return await response.blob() as T;
  return await response.json() as T;
}

export const api = {
  get: <T,>(path: string) => request<T>(path),
  post: <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body) }),
  put: <T,>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T,>(path: string) => request<T>(path, { method: 'DELETE' }),
  login: (username: string, password: string) => request<{ access_token: string; refresh_token: string; user: SessionUser }>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password, device_label: 'English App Admin', platform: 'web' }) }, false),
  session: () => request<{ user: SessionUser }>('/auth/session'),
  logout: () => request<void>('/auth/logout', { method: 'POST' }, false),
  audio: async (contentId: string, assetId: string) => request<Blob>(`/admin/lessons/${contentId}/audio-assets/${encodeURIComponent(assetId)}`),
};

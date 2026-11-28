import { MOCK, mockCall } from './mock';
export const API = (import.meta as any).env?.VITE_API_URL ??
  (['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://127.0.0.1:5060' : 'https://edudesk-api.example.invalid');
export type Role = 'Admin' | 'Instructor';
export type User = { id: number; email: string; fullName: string; role: Role };
export const session = () => { const t = localStorage.getItem('ed.token'), u = localStorage.getItem('ed.user'); return t && u ? { token: t, user: JSON.parse(u) as User } : null; };
export const saveSession = (t: string, u: User) => { localStorage.setItem('ed.token', t); localStorage.setItem('ed.user', JSON.stringify(u)); };
export const logout = () => { localStorage.removeItem('ed.token'); localStorage.removeItem('ed.user'); location.href = '/login'; };
export async function api<T = any>(path: string, body?: unknown, method?: string): Promise<T> {
  const s = session(); const m = method ?? (body !== undefined ? 'POST' : 'GET');
  if (MOCK) {
    const r = await mockCall(m, path, body as any, s?.token ?? null);
    if (!r.ok) { if (r.status === 401 && s) logout(); throw new Error(r.message); }
    return r.data as T;
  }
  let res: Response;
  try {
    res = await fetch(`${API}/api/${path}`, { method: m, headers: { 'content-type': 'application/json', ...(s ? { Authorization: `Bearer ${s.token}` } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch { throw new Error('Cannot reach the server.'); }
  if (res.status === 401 && s) logout();
  const text = await res.text(); const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.message ?? (res.status === 403 ? 'Not allowed for your role.' : `Request failed (${res.status})`));
  return data as T;
}
export const egp = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} EGP`;
export const tone = (s: string) => ({ Running: 'green', Active: 'green', Upcoming: 'blue', Finished: '', Withdrawn: 'red', Full: 'amber' } as Record<string, string>)[s] ?? '';
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const d10 = (s?: string | null) => (s ? s.slice(0, 10) : '-');
export const hm = (s?: string | null) => (s ? new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-');

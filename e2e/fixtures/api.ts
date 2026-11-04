import { request, type APIRequestContext } from '@playwright/test';
import { credentials } from './seed.js';

export const API_URL = process.env['API_URL'] ?? 'http://localhost:7402';

export async function apiAs(userKey: string): Promise<APIRequestContext> {
  const c = credentials(userKey);
  const anonymous = await request.newContext({ baseURL: API_URL });
  const body: Record<string, string> = { email: c.email, password: c.password };
  if (c.role === 'owner' && c.clinicSlug) body['clinicSlug'] = c.clinicSlug;
  const login = await anonymous.post('/api/v1/auth/login', { data: body });
  if (!login.ok()) throw new Error(`api login failed for ${userKey}: ${login.status()}`);
  const { accessToken } = (await login.json()) as { accessToken: string };
  await anonymous.dispose();
  return request.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { authorization: `Bearer ${accessToken}` },
  });
}

export async function freeSlotStart(
  api: APIRequestContext,
  clinicSlug: string,
  vetUserId: string,
  durationMinutes: number,
  variant: number,
): Promise<string> {
  for (let offset = 7 + variant; offset < 7 + variant + 21; offset++) {
    const day = new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const res = await api.get(`/api/v1/clinics/${clinicSlug}/availability`, {
      params: { vetUserId, date: day, durationMinutes },
    });
    if (!res.ok()) continue;
    const { slots } = (await res.json()) as { slots: { startsAt: string }[] };
    const slot = slots[(variant * 3) % Math.max(slots.length, 1)];
    if (slot) return slot.startsAt;
  }
  throw new Error(`no free ${durationMinutes}-minute slot for ${vetUserId}`);
}

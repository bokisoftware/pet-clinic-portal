import { expect, type APIResponse, type Page } from '@playwright/test';

export type Session = {
  token: string;
  userId: string;
  email: string;
  clinicId: string | null;
  clinicSlug: string | null;
};

export type Invoice = {
  id: string;
  number: string;
  status: 'draft' | 'issued' | 'paid' | 'void';
  petId: string;
  appointmentId: string | null;
  issuedAt: string | null;
  paidAt: string | null;
};

export const EVENT_TIMEOUT = 60_000;

export async function session(page: Page): Promise<Session> {
  const res = await page.request.post('/api/v1/auth/refresh');
  expect(res.status(), 'the page has a refresh cookie').toBe(200);
  const body = (await res.json()) as {
    accessToken: string;
    user: { id: string; email: string; clinicId: string | null; clinicSlug: string | null };
  };
  return {
    token: body.accessToken,
    userId: body.user.id,
    email: body.user.email,
    clinicId: body.user.clinicId,
    clinicSlug: body.user.clinicSlug,
  };
}

function bearer(s: Session) {
  return { authorization: `Bearer ${s.token}` };
}

export async function getAs(page: Page, s: Session, path: string): Promise<APIResponse> {
  return page.request.get(path, { headers: bearer(s) });
}

export async function postAs(page: Page, s: Session, path: string, data?: unknown): Promise<APIResponse> {
  return page.request.post(path, { headers: bearer(s), ...(data === undefined ? {} : { data }) });
}

export async function petIdByName(page: Page, s: Session, name: string): Promise<string> {
  const res = await getAs(page, s, '/api/v1/pets');
  expect(res.ok()).toBe(true);
  const body = (await res.json()) as
    { id: string; name: string }[] | { items: { id: string; name: string }[] };
  const pets = Array.isArray(body) ? body : body.items;
  const found = pets.find((p) => p.name === name);
  if (!found) throw new Error(`no pet named ${name}`);
  return found.id;
}

export async function invoicesFor(page: Page, s: Session, petId: string): Promise<Invoice[]> {
  const res = await getAs(page, s, `/api/billing/invoices?petId=${petId}&pageSize=50`);
  if (!res.ok()) return [];
  return ((await res.json()) as { items: Invoice[] }).items;
}

export async function ownerInvoices(page: Page, s: Session): Promise<Invoice[]> {
  const res = await getAs(page, s, '/api/billing/invoices?pageSize=50');
  if (!res.ok()) return [];
  return ((await res.json()) as { items: Invoice[] }).items;
}

export async function documentsKnowsPet(page: Page, s: Session, petId: string): Promise<number> {
  return (await getAs(page, s, `/api/documents/pets/${petId}/files`)).status();
}

export async function scenarioProgress(page: Page, s: Session): Promise<Record<string, boolean>> {
  const res = await getAs(page, s, '/api/v1/demo/scenarios');
  expect(res.ok()).toBe(true);
  return (await res.json()) as Record<string, boolean>;
}

export async function freeSlot(page: Page, s: Session, vetUserId: string): Promise<string> {
  for (let offset = 3; offset < 30; offset++) {
    const day = new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const res = await getAs(
      page,
      s,
      `/api/v1/clinics/${s.clinicSlug}/availability?vetUserId=${vetUserId}&date=${day}&durationMinutes=30`,
    );
    if (!res.ok()) continue;
    const { slots } = (await res.json()) as { slots: { startsAt: string }[] };
    if (slots[0]) return slots[0].startsAt;
  }
  throw new Error(`no free slot for ${vetUserId}`);
}

export async function expectPdf(response: APIResponse): Promise<void> {
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  const body = await response.body();
  expect(body.length, 'PDF size in bytes').toBeGreaterThan(1_000);
  expect(body.subarray(0, 5).toString('latin1')).toBe('%PDF-');
}

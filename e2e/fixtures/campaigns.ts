import type { Page, Route } from '@playwright/test';
import { clinic } from './seed.js';

export const CAMPAIGN_DRAFT_ID = '0b000000-0000-4000-8000-0000000000d1';
export const CAMPAIGN_SENT_ID = '0b000000-0000-4000-8000-0000000000d2';
export const MAIL_ID = 'e2e-mail-1';

const body = [
  'Our records show that a vaccination for your pet is due or overdue. Keeping vaccinations up to date protects your pet and the animals around it.',
  'Book a visit in the portal and we will check what is needed.',
].join('\n\n');

function campaign(clinicId: string, id: string, status: 'draft' | 'sent') {
  return {
    id,
    clinicId,
    clinicName: 'North Paws Veterinary Clinic',
    name: status === 'draft' ? 'Vaccination reminder for dogs and cats this autumn' : 'Spring news',
    status,
    audience: { species: ['dog', 'cat'], vaccinationDue: true },
    channels: { inApp: true, email: true },
    subject: 'Time for a vaccination check',
    body,
    ctaLabel: 'Book a visit',
    ctaUrl: '/portal/north-paws/appointments/new',
    scheduledAt: null,
    sentAt: status === 'sent' ? '2026-10-30T09:00:00Z' : null,
    createdBy: '00000000-0000-4000-8000-000200000002',
    createdAt: '2026-10-29T09:00:00Z',
    updatedAt: '2026-10-30T09:00:00Z',
    summary:
      status === 'sent'
        ? {
            recipients: 42,
            delivered: 84,
            opened: 31,
            clicked: 12,
            people: { recipients: 42, delivered: 42, opened: 25, clicked: 10 },
          }
        : {
            recipients: 0,
            delivered: 0,
            opened: 0,
            clicked: 0,
            people: { recipients: 0, delivered: 0, opened: 0, clicked: 0 },
          },
  };
}

const stats = {
  recipients: 42,
  people: { recipients: 42, delivered: 42, opened: 25, clicked: 10 },
  email: { sent: 41, failed: 1, opened: 22, clicked: 9, unsubscribed: 1 },
  inApp: { sent: 42, read: 9, clicked: 3 },
  rates: { emailOpen: 0.5366, emailClick: 0.2195, inAppRead: 0.2143, inAppClick: 0.0714 },
  links: [
    {
      url: 'http://localhost:8080/portal/north-paws/appointments/new?utm=a-rather-long-tracking-value',
      clicks: 10,
      uniqueClickers: 9,
    },
    { url: 'https://example.com/clinic-news', clicks: 2, uniqueClickers: 2 },
  ],
  timeline: Array.from({ length: 30 }, (_, index) => ({
    at: new Date(Date.UTC(2026, 9, 30, 9 + index)).toISOString(),
    opened: index % 5,
    clicked: index % 3 === 0 ? 1 : 0,
    read: index % 4 === 0 ? 2 : 0,
  })),
};

const mailItems = [
  {
    id: MAIL_ID,
    from: 'North Paws Veterinary Clinic',
    subject: 'Time for a vaccination check',
    snippet: 'Our records show that a vaccination for your pet is due or overdue.',
    receivedAt: '2026-10-30T09:00:00Z',
    read: false,
  },
  {
    id: 'e2e-mail-2',
    from: 'North Paws Veterinary Clinic',
    subject: 'Your appointment is confirmed for Monday at 10:30 with Dr. Ana Novak',
    snippet: 'See you on Monday. Bring the vaccination booklet if you have one.',
    receivedAt: '2026-10-28T09:00:00Z',
    read: true,
  },
];

const mailHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Time for a vaccination check</title></head><body style="font-family:sans-serif;margin:0;padding:24px;background:#f4f5f7">
<div style="max-width:560px;margin:0 auto;background:#fff;padding:24px;border-radius:12px">
<h1 style="font-size:18px">North Paws Veterinary Clinic</h1>
<p>Our records show that a vaccination for your pet is due or overdue.</p>
<p><a href="https://example.com/news" style="background:#1f4e79;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Book a visit</a></p>
</div></body></html>`;

const preview = {
  count: 42,
  sample: [
    { displayName: 'Sam Rivera', email: 'sam.rivera@example.com' },
    { displayName: 'Jordan Blake', email: 'jordan.blake@example.com' },
    {
      displayName: 'Alexandra Konstantinopoulou-Whitfield',
      email: 'alexandra.konstantinopoulou.whitfield@example.com',
    },
  ],
};

function json(route: Route, value: unknown): Promise<void> {
  return route.fulfill({ json: value });
}

export async function mockCampaigns(page: Page, clinicKey = 'northPaws'): Promise<void> {
  const clinicId = clinic(clinicKey).id;
  const draft = campaign(clinicId, CAMPAIGN_DRAFT_ID, 'draft');
  const sent = campaign(clinicId, CAMPAIGN_SENT_ID, 'sent');
  await page.route(/\/api\/campaigns\/v1\/campaigns(\?.*)?$/, (route) =>
    json(route, { items: [draft, sent] }),
  );
  await page.route(/\/api\/campaigns\/v1\/campaigns\/[0-9a-f-]{36}$/, (route) =>
    json(route, route.request().url().endsWith(CAMPAIGN_SENT_ID) ? sent : draft),
  );
  await page.route(/\/api\/campaigns\/v1\/campaigns\/[0-9a-f-]{36}\/stats$/, (route) => json(route, stats));
  await page.route(/\/api\/campaigns\/v1\/campaigns\/[0-9a-f-]{36}\/audience-preview$/, (route) =>
    json(route, preview),
  );
  await page.route(/\/api\/campaigns\/v1\/audience-preview$/, (route) => json(route, preview));
}

export async function mockMailbox(page: Page): Promise<void> {
  await page.route(/\/api\/campaigns\/v1\/mailbox$/, (route) => json(route, { items: mailItems }));
  await page.route(/\/api\/campaigns\/v1\/mailbox\/[^/]+$/, (route) =>
    json(route, {
      id: MAIL_ID,
      from: 'North Paws Veterinary Clinic',
      to: 'mia.walker@test.com',
      subject: 'Time for a vaccination check',
      receivedAt: '2026-10-30T09:00:00Z',
      html: mailHtml,
      text: 'Our records show that a vaccination for your pet is due or overdue.',
    }),
  );
}

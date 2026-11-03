import type { AudiencePreview, Campaign, CampaignStats, MailboxItem, MailboxMessage } from '../api/campaigns';
import type { AdminClinic } from '../api/types';
import { northPaws, southTails } from './admin-fixtures';

export const CAMPAIGN_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccc0001';

export const draftCampaign: Campaign = {
  id: CAMPAIGN_ID,
  clinicId: northPaws.id,
  clinicName: northPaws.name,
  name: 'Vaccination reminder',
  status: 'draft',
  audience: { species: ['dog'] },
  channels: { inApp: true, email: true },
  subject: 'Time for a vaccination check',
  body: 'A vaccination is due.\n\nBook a visit in the portal.',
  ctaLabel: 'Book a visit',
  ctaUrl: '/portal/north-paws/appointments/new',
  scheduledAt: null,
  sentAt: null,
  createdBy: '44444444-4444-4444-8444-444444444444',
  createdAt: '2026-06-14T10:00:00Z',
  updatedAt: '2026-06-14T10:00:00Z',
  summary: {
    recipients: 0,
    delivered: 0,
    opened: 0,
    clicked: 0,
    people: { recipients: 0, delivered: 0, opened: 0, clicked: 0 },
  },
};

export const sentCampaign: Campaign = {
  ...draftCampaign,
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccc0002',
  name: 'Spring news',
  status: 'sent',
  sentAt: '2026-06-10T09:00:00Z',
  summary: {
    recipients: 4,
    delivered: 8,
    opened: 3,
    clicked: 2,
    people: { recipients: 4, delivered: 4, opened: 2, clicked: 1 },
  },
};

export const sandboxCampaign: Campaign = {
  ...sentCampaign,
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccc0003',
  clinicId: 'dddddddd-dddd-4ddd-8ddd-dddddddd0001',
  clinicName: 'Riverside Vets',
  name: 'Sandbox campaign',
};

export const southCampaign: Campaign = {
  ...draftCampaign,
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccc0004',
  clinicId: southTails.id,
  clinicName: southTails.name,
  name: 'South news',
  status: 'scheduled',
  scheduledAt: '2026-06-20T09:00:00Z',
};

export const preview: AudiencePreview = {
  count: 7,
  sample: [
    { displayName: 'Sam Rivera', email: 'sam@example.com' },
    { displayName: 'Jordan Blake', email: 'jordan@example.com' },
  ],
};

export const stats: CampaignStats = {
  recipients: 4,
  people: { recipients: 4, delivered: 4, opened: 2, clicked: 1 },
  email: { sent: 4, failed: 1, opened: 2, clicked: 1, unsubscribed: 1 },
  inApp: { sent: 4, read: 1, clicked: 1 },
  rates: { emailOpen: 0.5, emailClick: 0.25, inAppRead: 0.25, inAppClick: 0.25 },
  links: [
    { url: `${window.location.origin}/portal/north-paws/appointments/new`, clicks: 3, uniqueClickers: 2 },
    { url: 'https://example.com/news', clicks: 1, uniqueClickers: 1 },
  ],
  timeline: [
    { at: '2026-06-10T09:00:00Z', opened: 1, clicked: 0, read: 1 },
    { at: '2026-06-10T10:00:00Z', opened: 1, clicked: 2, read: 0 },
    { at: '2026-06-10T11:00:00Z', opened: 0, clicked: 0, read: 0 },
  ],
};

export const mailItems: MailboxItem[] = [
  {
    id: 'mail-1',
    from: 'North Paws',
    subject: 'Time for a vaccination check',
    snippet: 'A vaccination is due.',
    receivedAt: '2026-06-15T08:00:00Z',
    read: false,
  },
  {
    id: 'mail-2',
    from: 'North Paws',
    subject: 'Your visit is confirmed',
    snippet: 'See you on Monday.',
    receivedAt: '2026-06-12T08:00:00Z',
    read: true,
  },
];

export const mailMessage: MailboxMessage = {
  id: 'mail-1',
  from: 'North Paws',
  to: 'mia@example.com',
  subject: 'Time for a vaccination check',
  receivedAt: '2026-06-15T08:00:00Z',
  html: '<html><head></head><body><p>A vaccination is due.</p><a href="http://localhost/t/c/x">Book a visit</a></body></html>',
  text: 'A vaccination is due.',
};

export const adminClinicList: AdminClinic[] = [
  { ...northPaws, demoSandbox: false },
  { ...southTails, isActive: true, demoSandbox: false },
  {
    ...northPaws,
    id: 'dddddddd-dddd-4ddd-8ddd-dddddddd0001',
    slug: 'demo-01',
    name: 'Riverside Vets',
    demoSandbox: true,
  },
];

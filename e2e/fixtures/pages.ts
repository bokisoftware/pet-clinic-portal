import { CAMPAIGN_DRAFT_ID, CAMPAIGN_SENT_ID } from './campaigns.js';
import { clinic, manifest, pet } from './seed.js';

export type PortalPage = { key: string; path: string; ready: string };

export const northPaws = clinic('northPaws').slug;

export const PUBLIC: PortalPage[] = [
  { key: 'public/landing', path: '/', ready: 'landing-page' },
  { key: 'public/clinic-login', path: '/login', ready: 'clinic-login-page' },
  { key: 'public/owner-login', path: `/portal/${northPaws}`, ready: 'login-link-button' },
  { key: 'public/owner-register', path: `/portal/${northPaws}/register`, ready: 'register-button' },
  { key: 'public/admin-login', path: '/admin/login', ready: 'login-link-button' },
  { key: 'public/signup', path: '/signup', ready: 'demo-callout' },
  { key: 'public/privacy', path: '/privacy', ready: 'privacy-page' },
  { key: 'public/forgot', path: '/forgot', ready: 'forgot-password-page' },
  { key: 'public/reset', path: '/reset', ready: 'reset-password-page' },
  { key: 'public/verify', path: '/verify', ready: 'verify-email-page' },
  { key: 'public/login-link', path: '/login-link', ready: 'login-link-failed' },
  { key: 'public/not-found', path: '/no-such-page', ready: 'not-found-page' },
  { key: 'demo/start', path: '/demo', ready: 'demo-start-page' },
  { key: 'demo/how-it-works', path: '/demo/how-it-works', ready: 'how-demo-works-page' },
];

export const OWNER: PortalPage[] = [
  { key: 'owner/home', path: 'home', ready: 'home-page' },
  { key: 'owner/pets', path: 'pets', ready: 'owner-shell' },
  { key: 'owner/pet', path: `pets/${pet('max').id}`, ready: 'pet-detail-name' },
  { key: 'owner/appointments', path: 'appointments', ready: 'appointments-page' },
  { key: 'owner/book', path: 'appointments/new', ready: 'book-appointment-page' },
  {
    key: 'owner/appointment',
    path: `appointments/${manifest().appointments['maxEarCompleted']}`,
    ready: 'owner-appointment-page',
  },
  { key: 'owner/invoices', path: 'invoices', ready: 'invoices-page' },
  { key: 'owner/messages', path: 'messages', ready: 'owner-shell' },
  { key: 'owner/assistant', path: 'assistant', ready: 'owner-shell' },
  { key: 'owner/articles', path: 'articles', ready: 'articles-page' },
  { key: 'owner/account', path: 'account', ready: 'owner-shell' },
  { key: 'owner/account-appearance', path: 'account?tab=appearance', ready: 'theme-section' },
  { key: 'owner/account-ai', path: 'account?tab=ai', ready: 'ai-settings-section' },
];

export const VET: PortalPage[] = [
  { key: 'vet/today', path: '/clinic/today', ready: 'today-page' },
  { key: 'vet/schedule', path: '/clinic/schedule', ready: 'vet-shell' },
  { key: 'vet/patients', path: '/clinic/patients', ready: 'patients-page' },
  { key: 'vet/patient', path: `/clinic/patients/${pet('max').id}`, ready: 'patient-detail-page' },
  { key: 'vet/inbox', path: '/clinic/inbox', ready: 'vet-shell' },
  { key: 'vet/billing', path: '/clinic/billing', ready: 'billing-page' },
  { key: 'vet/settings', path: '/clinic/settings', ready: 'vet-shell' },
  { key: 'vet/settings-team', path: '/clinic/settings?tab=team', ready: 'vet-shell' },
  { key: 'vet/settings-documents', path: '/clinic/settings?tab=documents', ready: 'vet-shell' },
  { key: 'vet/settings-ai', path: '/clinic/settings?tab=ai', ready: 'ai-settings-section' },
  { key: 'vet/settings-appearance', path: '/clinic/settings?tab=appearance', ready: 'theme-section' },
  { key: 'vet/settings-account', path: '/clinic/settings?tab=account', ready: 'vet-shell' },
];

export const ADMIN: PortalPage[] = [
  { key: 'admin/overview', path: '/admin/overview', ready: 'admin-shell' },
  { key: 'admin/clinics', path: '/admin/clinics', ready: 'clinics-page' },
  { key: 'admin/demo-clinics', path: '/admin/clinics?view=demo', ready: 'demo-clinics-note' },
  { key: 'admin/knowledge', path: '/admin/knowledge', ready: 'admin-shell' },
  { key: 'admin/analytics', path: '/admin/analytics', ready: 'analytics-kpis' },
  { key: 'admin/administrators', path: '/admin/administrators', ready: 'admin-shell' },
  { key: 'admin/settings', path: '/admin/settings', ready: 'theme-section' },
  { key: 'admin/settings-ai', path: '/admin/settings?tab=ai', ready: 'ai-settings-section' },
  { key: 'admin/campaigns', path: '/admin/campaigns', ready: 'campaign-row' },
  { key: 'admin/campaign-new', path: '/admin/campaigns/new', ready: 'campaign-clinic-select' },
  {
    key: 'admin/campaign-edit',
    path: `/admin/campaigns/${CAMPAIGN_DRAFT_ID}/edit`,
    ready: 'recipients-count',
  },
  { key: 'admin/campaign', path: `/admin/campaigns/${CAMPAIGN_SENT_ID}`, ready: 'campaign-funnel' },
];

export const MANAGER: PortalPage[] = [
  { key: 'vet/campaigns', path: '/clinic/campaigns', ready: 'campaign-row' },
  { key: 'vet/campaign-new', path: '/clinic/campaigns/new', ready: 'campaign-name-input' },
  {
    key: 'vet/campaign-edit',
    path: `/clinic/campaigns/${CAMPAIGN_DRAFT_ID}/edit`,
    ready: 'recipients-count',
  },
  { key: 'vet/campaign', path: `/clinic/campaigns/${CAMPAIGN_SENT_ID}`, ready: 'campaign-funnel' },
];

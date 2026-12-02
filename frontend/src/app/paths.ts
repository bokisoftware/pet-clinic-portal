import { generatePath } from 'react-router';
import { toShortId } from '../utils/ids';
import type { PetTab } from '../portals/owner/pages/PetDetailPage/PetDetailPage';
import type { PatientTab } from '../portals/vet/pages/PatientDetailPage/PatientDetailPage';

type SearchValue = string | number | null | undefined;

type Search = Record<string, SearchValue>;

export type BookingSearch = { petId?: string; duration?: number; reason?: string };

export const PUBLIC = {
  home: '/',
  clinicLogin: '/login',
  demo: '/demo',
  demoHow: '/demo/how-it-works',
  demoAi: '/demo/ai',
  adminLogin: '/admin/login',
  signup: '/signup',
  privacy: '/privacy',
  forgot: '/forgot',
  reset: '/reset',
  verify: '/verify',
  loginLink: '/login-link',
} as const;

export const MOUNT = { owner: '/portal/:clinicSlug', vet: '/clinic', admin: '/admin' } as const;

export const OWNER = {
  register: 'register',
  activate: 'activate',
  home: 'home',
  pets: 'pets',
  pet: 'pets/:petId',
  appointments: 'appointments',
  book: 'appointments/new',
  appointment: 'appointments/:appointmentId',
  invoices: 'invoices',
  invoice: 'invoices/:invoiceId',
  payInvoice: 'invoices/:invoiceId/pay',
  messages: 'messages',
  conversation: 'messages/:conversationId',
  assistant: 'assistant',
  chat: 'assistant/:conversationId',
  account: 'account',
  articles: 'articles',
  article: 'articles/:articleId',
} as const;

export const VET = {
  today: 'today',
  billing: 'billing',
  schedule: 'schedule',
  appointment: 'appointments/:appointmentId',
  inbox: 'inbox',
  conversation: 'inbox/:conversationId',
  patients: 'patients',
  patient: 'patients/:petId',
  settings: 'settings',
  campaigns: 'campaigns',
  newCampaign: 'campaigns/new',
  campaign: 'campaigns/:campaignId',
  editCampaign: 'campaigns/:campaignId/edit',
} as const;

export const ADMIN = {
  overview: 'overview',
  clinics: 'clinics',
  clinic: 'clinics/:clinicId',
  knowledge: 'knowledge',
  article: 'knowledge/:articleId',
  analytics: 'analytics',
  campaigns: 'campaigns',
  newCampaign: 'campaigns/new',
  campaign: 'campaigns/:campaignId',
  editCampaign: 'campaigns/:campaignId/edit',
  administrators: 'administrators',
  settings: 'settings',
} as const;

function withSearch(path: string, search: Search = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function shortOrNothing(id: string | undefined): string | undefined {
  return id ? toShortId(id) : undefined;
}

const owner = (clinicSlug: string, path: string) => `${generatePath(MOUNT.owner, { clinicSlug })}/${path}`;
const vet = (path: string) => `${MOUNT.vet}/${path}`;
const admin = (path: string) => `${MOUNT.admin}/${path}`;

export const ownerPath = {
  login: (clinicSlug: string) => generatePath(MOUNT.owner, { clinicSlug }),
  register: (clinicSlug: string) => owner(clinicSlug, OWNER.register),
  home: (clinicSlug: string) => owner(clinicSlug, OWNER.home),
  pets: (clinicSlug: string) => owner(clinicSlug, OWNER.pets),
  pet: (clinicSlug: string, petId: string, tab?: PetTab) =>
    withSearch(owner(clinicSlug, generatePath(OWNER.pet, { petId: toShortId(petId) })), { tab }),
  appointments: (clinicSlug: string, pet?: string) =>
    withSearch(owner(clinicSlug, OWNER.appointments), { pet: shortOrNothing(pet) }),
  appointment: (clinicSlug: string, appointmentId: string) =>
    owner(clinicSlug, generatePath(OWNER.appointment, { appointmentId: toShortId(appointmentId) })),
  book: (clinicSlug: string, search: BookingSearch = {}) =>
    withSearch(owner(clinicSlug, OWNER.book), { ...search, petId: shortOrNothing(search.petId) }),
  invoices: (clinicSlug: string, pet?: string) =>
    withSearch(owner(clinicSlug, OWNER.invoices), { pet: shortOrNothing(pet) }),
  invoice: (clinicSlug: string, invoiceId: string) =>
    owner(clinicSlug, generatePath(OWNER.invoice, { invoiceId: toShortId(invoiceId) })),
  payInvoice: (clinicSlug: string, invoiceId: string) =>
    owner(clinicSlug, generatePath(OWNER.payInvoice, { invoiceId: toShortId(invoiceId) })),
  messages: (clinicSlug: string) => owner(clinicSlug, OWNER.messages),
  conversation: (clinicSlug: string, conversationId: string) =>
    owner(clinicSlug, generatePath(OWNER.conversation, { conversationId: toShortId(conversationId) })),
  assistant: (clinicSlug: string, petId?: string) =>
    withSearch(owner(clinicSlug, OWNER.assistant), { petId: shortOrNothing(petId) }),
  chat: (clinicSlug: string, conversationId: string) =>
    owner(clinicSlug, generatePath(OWNER.chat, { conversationId: toShortId(conversationId) })),
  account: (clinicSlug: string) => owner(clinicSlug, OWNER.account),
  articles: (clinicSlug: string) => owner(clinicSlug, OWNER.articles),
  article: (clinicSlug: string, articleId: string) =>
    owner(clinicSlug, generatePath(OWNER.article, { articleId: toShortId(articleId) })),
};

export const vetPath = {
  today: () => vet(VET.today),
  billing: (status?: string) => withSearch(vet(VET.billing), { status }),
  schedule: () => vet(VET.schedule),
  appointment: (appointmentId: string) =>
    vet(generatePath(VET.appointment, { appointmentId: toShortId(appointmentId) })),
  inbox: () => vet(VET.inbox),
  conversation: (conversationId: string) =>
    vet(generatePath(VET.conversation, { conversationId: toShortId(conversationId) })),
  patients: () => vet(VET.patients),
  patient: (petId: string, tab?: PatientTab, invoice?: string) =>
    withSearch(vet(generatePath(VET.patient, { petId: toShortId(petId) })), { tab, invoice }),
  settings: () => vet(VET.settings),
  campaigns: () => vet(VET.campaigns),
};

export const adminPath = {
  overview: () => admin(ADMIN.overview),
  clinics: (view?: 'demo') => withSearch(admin(ADMIN.clinics), { view }),
  clinic: (clinicId: string) => admin(generatePath(ADMIN.clinic, { clinicId: toShortId(clinicId) })),
  knowledge: () => admin(ADMIN.knowledge),
  newArticle: () => admin(generatePath(ADMIN.article, { articleId: 'new' })),
  article: (articleId: string) => admin(generatePath(ADMIN.article, { articleId: toShortId(articleId) })),
  analytics: () => admin(ADMIN.analytics),
  campaigns: () => admin(ADMIN.campaigns),
  administrators: () => admin(ADMIN.administrators),
  settings: () => admin(ADMIN.settings),
};

export function appOrigin(): string {
  return window.location.origin;
}

export function appHost(): string {
  return window.location.host;
}

export function appUrl(path: string): string {
  return `${appOrigin()}${path}`;
}

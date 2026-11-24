import type { DemoRole } from '../api/generated';
import type { ScenarioStep, Scenario, ScenarioPlace, RouteTick } from './scenarios.types';
import { MOUNT, ownerPath } from '../app/paths';
import { toShortId } from './ids';

export const SCENARIOS: Scenario[] = [
  {
    id: 'visit',
    title: 'From booking to paid invoice',
    summary: 'The owner gets a notification when the appointment is confirmed, completed and invoiced.',
    steps: [
      {
        key: 'visit.booked',
        label: 'Book an appointment for Biscuit or Miso',
        role: 'owner',
        path: 'appointments/new',
      },
      { key: 'visit.confirmed', label: 'Confirm the request on Today', role: 'vet', path: 'today' },
      {
        key: 'visit.completed',
        label: 'Open the appointment and complete it',
        role: 'vet',
        path: 'schedule',
      },
      { key: 'visit.invoiced', label: 'Issue the drafted invoice in Billing', role: 'vet', path: 'billing' },
      { key: 'visit.paid', label: 'Pay the invoice (simulated)', role: 'owner', path: 'invoices' },
    ],
  },
  {
    id: 'import',
    title: 'Import records from a letter',
    summary: 'Turn a referral letter into records, then check them before saving.',
    steps: [
      { key: 'import.opened', label: "Open Biscuit's record", role: 'vet', path: 'patients' },
      {
        key: 'import.added',
        label: 'Import the sample referral letter and add the records',
        role: 'vet',
        path: 'patients',
      },
    ],
  },
  {
    id: 'insights',
    title: 'Weight changes and likely no\u2011shows',
    summary: "See a weight change flagged on Biscuit's chart and Pepper marked as a likely no\u2011show.",
    steps: [
      { key: 'insights.weight', label: "Look at Biscuit's weight chart", role: 'vet', path: 'patients' },
      {
        key: 'insights.noshow',
        label: 'Find Pepper under likely no\u2011shows on Today',
        role: 'vet',
        path: 'today',
      },
    ],
  },
  {
    id: 'messages',
    title: 'Messages in real time',
    summary: 'Messages show up for the other side without reloading.',
    steps: [
      { key: 'messages.owner', label: 'Write to the clinic about Miso', role: 'owner', path: 'messages' },
      {
        key: 'messages.vet',
        label: 'Answer from the Inbox, or wait for the vet to reply',
        role: 'vet',
        path: 'inbox',
      },
    ],
  },
  {
    id: 'assistant',
    title: 'Ask the assistant',
    summary: "Answers come from the pet's records and clinic articles, with sources.",
    steps: [
      { key: 'assistant.opened', label: 'Open the Assistant', role: 'owner', path: 'assistant' },
      {
        key: 'assistant.asked',
        label: 'Ask about the last visit and open the sources',
        role: 'owner',
        path: 'assistant',
      },
    ],
  },
  {
    id: 'briefing',
    title: 'Read the weekly briefing',
    summary: "AI sums up your demo clinic's week: bookings, revenue and what needs a look.",
    steps: [
      { key: 'admin.briefing', label: 'Open the briefing on Overview', role: 'admin', path: 'overview' },
    ],
  },
  {
    id: 'analytics',
    title: 'Ask analytics a question',
    summary: 'Charts for your demo clinic, and answers in plain words about its data.',
    steps: [
      {
        key: 'admin.analytics.opened',
        label: 'Open Analytics and read what changed',
        role: 'admin',
        path: 'analytics',
      },
      {
        key: 'admin.asked',
        label: 'Ask a question, such as which services earned the most',
        role: 'admin',
        path: 'analytics',
      },
    ],
  },
  {
    id: 'campaign',
    title: 'Send a campaign',
    summary: "AI drafts a message for your demo clinic's pet owners. Send it, then read it as the owner.",
    steps: [
      {
        key: 'admin.campaign.drafted',
        label: 'Draft a campaign with AI',
        role: 'admin',
        path: 'campaigns/new',
      },
      {
        key: 'admin.campaign.sent',
        label: "Send it to your demo clinic's pet owners",
        role: 'admin',
        path: 'campaigns',
      },
      { key: 'admin.campaign.read', label: 'Read it in Mail as the pet owner', role: 'owner', path: '/mail' },
    ],
  },
  {
    id: 'clinic',
    title: 'Your clinic from the admin side',
    summary: 'The admin console shows the same clinic with its team and settings.',
    steps: [
      {
        key: 'admin.team',
        label: "Look at your clinic's team",
        role: 'admin',
        path: 'clinics/{clinic}?tab=team',
      },
      {
        key: 'admin.settings',
        label: "Open your clinic's settings",
        role: 'admin',
        path: 'clinics/{clinic}?tab=settings',
      },
    ],
  },
];

export function scenarioHref(step: ScenarioStep, place: ScenarioPlace): string {
  if (step.path.startsWith('/')) return step.path;
  if (step.role === 'vet') return `${MOUNT.vet}/${step.path}`;
  if (step.role === 'owner') return `${ownerPath.login(place.clinicSlug)}/${step.path}`;
  const clinic = place.clinicId ? toShortId(place.clinicId) : null;
  if (step.path.includes('{clinic}')) {
    return clinic ? `${MOUNT.admin}/${step.path.replace('{clinic}', clinic)}` : `${MOUNT.admin}/clinics`;
  }
  return `${MOUNT.admin}/${step.path}`;
}

const ROUTE_TICKS: RouteTick[] = [
  { pattern: /^\/clinic\/patients\/[^/]+/, keys: ['import.opened', 'insights.weight'] },
  { pattern: /^\/clinic\/today/, keys: ['insights.noshow'] },
  { pattern: /^\/portal\/[^/]+\/assistant/, keys: ['assistant.opened'] },
  { pattern: /^\/admin\/overview/, keys: ['admin.briefing'] },
  { pattern: /^\/admin\/analytics/, keys: ['admin.analytics.opened'] },
];

const STORAGE_KEY = 'pp-scenarios';
const listeners = new Set<() => void>();
let ticks: Record<string, true> = readTicks();

function readTicks(): Record<string, true> {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (typeof parsed !== 'object' || parsed === null) return {};
    return Object.fromEntries(Object.keys(parsed).map((key) => [key, true as const]));
  } catch {
    return {};
  }
}

export function clientTicks(): Record<string, true> {
  return ticks;
}

export function subscribeScenarios(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function markScenarioStep(...keys: string[]): void {
  const fresh = keys.filter((key) => !ticks[key]);
  if (fresh.length === 0) return;
  ticks = { ...ticks, ...Object.fromEntries(fresh.map((key) => [key, true as const])) };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(ticks));
  } catch {
    return;
  } finally {
    for (const listener of listeners) listener();
  }
}

export function markRoute(pathname: string, role?: DemoRole): void {
  for (const tick of ROUTE_TICKS) if (tick.pattern.test(pathname)) markScenarioStep(...tick.keys);
  if (role === 'owner' && ticks['admin.campaign.sent'] && /^\/mail\/[^/]+/.test(pathname)) {
    markScenarioStep('admin.campaign.read');
  }
}

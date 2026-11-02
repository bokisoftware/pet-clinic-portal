export type ScenarioRole = 'vet' | 'owner';
export type ScenarioStep = { key: string; label: string; role: ScenarioRole; path: string };
export type Scenario = { id: string; title: string; summary: string; steps: ScenarioStep[] };

export const SCENARIOS: Scenario[] = [
  {
    id: 'visit',
    title: 'From booking to paid invoice',
    summary: 'Crosses the api, Kafka and the billing service and comes back as a notification.',
    steps: [
      {
        key: 'visit.booked',
        label: 'Book a visit for Biscuit or Miso',
        role: 'owner',
        path: 'appointments/new',
      },
      { key: 'visit.confirmed', label: 'Confirm the request on Today', role: 'vet', path: 'today' },
      { key: 'visit.completed', label: 'Open the visit and complete it', role: 'vet', path: 'schedule' },
      { key: 'visit.invoiced', label: 'Issue the drafted invoice in Billing', role: 'vet', path: 'billing' },
      { key: 'visit.paid', label: 'Pay the invoice (simulated)', role: 'owner', path: 'invoices' },
    ],
  },
  {
    id: 'import',
    title: 'Import records from a letter',
    summary: 'The model reads a referral letter and proposes structured records you review.',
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
    title: 'Insights',
    summary: 'Weight anomalies and no-show risk come from the Python insights service.',
    steps: [
      { key: 'insights.weight', label: "Look at Biscuit's weight chart", role: 'vet', path: 'patients' },
      {
        key: 'insights.noshow',
        label: 'Find Pepper under likely no-shows on Today',
        role: 'vet',
        path: 'today',
      },
    ],
  },
  {
    id: 'messages',
    title: 'Messages in real time',
    summary: 'Messages arrive over a socket and are written to the outbox as events.',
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
    summary: 'Answers come from the pet’s records and clinic articles, with sources.',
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
];

export function scenarioHref(step: ScenarioStep, clinicSlug: string): string {
  return step.role === 'vet' ? `/clinic/${step.path}` : `/portal/${clinicSlug}/${step.path}`;
}

const ROUTE_TICKS: { pattern: RegExp; keys: string[] }[] = [
  { pattern: /^\/clinic\/patients\/[^/]+/, keys: ['import.opened', 'insights.weight'] },
  { pattern: /^\/clinic\/today/, keys: ['insights.noshow'] },
  { pattern: /^\/portal\/[^/]+\/assistant/, keys: ['assistant.opened'] },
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

export function markRoute(pathname: string): void {
  for (const tick of ROUTE_TICKS) if (tick.pattern.test(pathname)) markScenarioStep(...tick.keys);
}

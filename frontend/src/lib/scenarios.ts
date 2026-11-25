import type { DemoRole } from '../api/generated';
import type { RouteTick } from './scenarios.types';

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

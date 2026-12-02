type Tracker = {
  track: (fill: (page: Record<string, unknown>) => Record<string, unknown>) => void;
};

export type TrackedMatch = { route: { path?: string | undefined } };

const SCRIPT_URL = '/stats/script.js';
let websiteId = '';

function isTracker(value: unknown): value is Tracker {
  return typeof value === 'object' && value !== null && 'track' in value && typeof value.track === 'function';
}

function tracker(): Tracker | null {
  const candidate: unknown = Reflect.get(window, 'umami');
  return isTracker(candidate) ? candidate : null;
}

export function routePattern(matches: readonly TrackedMatch[]): string {
  const parts = matches.map((match) => match.route.path ?? '').filter((part) => part !== '' && part !== '/');
  return `/${parts.join('/')}`.replace(/\/{2,}/g, '/');
}

export function initAnalytics(id: string = import.meta.env['VITE_UMAMI_WEBSITE_ID'] ?? ''): boolean {
  if (!id || websiteId) return false;
  websiteId = id;
  const script = document.createElement('script');
  script.defer = true;
  script.src = SCRIPT_URL;
  script.dataset['websiteId'] = id;
  script.dataset['hostUrl'] = '/stats';
  script.dataset['autoTrack'] = 'false';
  script.dataset['doNotTrack'] = 'true';
  document.head.appendChild(script);
  return true;
}

export function trackPage(pattern: string, demo: boolean): void {
  if (!websiteId) return;
  tracker()?.track((page) => ({ ...page, url: pattern, title: 'Pet Portal', tag: demo ? 'demo' : 'live' }));
}

export function resetAnalytics(): void {
  websiteId = '';
}

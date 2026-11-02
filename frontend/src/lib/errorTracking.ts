import type { ErrorEvent } from '@sentry/react';

const env = import.meta.env;

type ErrorTrackingOptions = { dsn: string; environment: string; release: string };

const defaults: ErrorTrackingOptions = {
  dsn: env['VITE_SENTRY_DSN'] ?? '',
  environment: env['VITE_SENTRY_ENVIRONMENT'] || env.MODE,
  release: env['VITE_SENTRY_RELEASE'] || `pet-portal-web@${env['VITE_APP_VERSION'] ?? 'unknown'}`,
};

let capture: ((error: unknown) => void) | null = null;
let waiting = false;
const queued: unknown[] = [];

export function scrubEvent<T extends ErrorEvent>(event: T): T {
  if (event.request) {
    const url = event.request.url?.split('?')[0];
    event.request = url === undefined ? {} : { url };
  }
  if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id };
  delete event.breadcrumbs;
  return event;
}

export async function initErrorTracking(options: ErrorTrackingOptions = defaults): Promise<boolean> {
  if (!options.dsn) return false;
  waiting = true;
  const sentry = await import('@sentry/react');
  sentry.init({
    dsn: options.dsn,
    environment: options.environment,
    release: options.release,
    sendDefaultPii: false,
    beforeSend: scrubEvent,
    beforeBreadcrumb: () => null,
  });
  capture = (error) => {
    sentry.captureException(error);
  };
  for (const error of queued.splice(0)) capture(error);
  return true;
}

export function reportError(error: unknown): void {
  if (capture) capture(error);
  else if (waiting) queued.push(error);
}

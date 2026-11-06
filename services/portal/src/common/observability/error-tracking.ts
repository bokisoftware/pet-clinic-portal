import {
  captureException,
  dedupeIntegration,
  flush,
  initWithoutDefaultIntegrations,
  linkedErrorsIntegration,
  withScope,
  type Event,
} from '@sentry/node-core';
import type { ErrorTrackingConfig } from '../config.js';
import type { ServerErrorContext, ServerErrorReporter } from '../http/errors.js';

export type ErrorTracker = {
  report: ServerErrorReporter;
  flush: (timeoutMs?: number) => Promise<void>;
};

export const noErrorTracker: ErrorTracker = { report: () => undefined, flush: async () => undefined };

const FLUSH_TIMEOUT_MS = 2000;

export function scrubEvent<T extends Event>(event: T): T {
  if (event.request) {
    const url = event.request.url?.split('?')[0];
    event.request = {
      ...(event.request.method === undefined ? {} : { method: event.request.method }),
      ...(url === undefined ? {} : { url }),
    };
  }
  if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id };
  delete event.breadcrumbs;
  delete event.extra;
  return event;
}

export function createErrorTracker(config: ErrorTrackingConfig): ErrorTracker {
  if (config.dsn === null) return noErrorTracker;
  initWithoutDefaultIntegrations({
    dsn: config.dsn,
    environment: config.environment,
    release: config.release,
    sendDefaultPii: false,
    integrations: [linkedErrorsIntegration(), dedupeIntegration()],
    beforeSend: scrubEvent,
    beforeBreadcrumb: () => null,
  });
  return {
    report: (error: unknown, context: ServerErrorContext) => {
      withScope((scope) => {
        scope.setTags({
          method: context.method,
          route: context.route,
          status: String(context.status),
          request_id: context.requestId,
        });
        captureException(error);
      });
    },
    flush: async (timeoutMs = FLUSH_TIMEOUT_MS) => {
      await flush(timeoutMs);
    },
  };
}

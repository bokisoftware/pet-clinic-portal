import type { SandboxEventStatus } from '../../../../../api/generated';
import type { StatusLook } from './EventsPanel.types';

export const STATUS: Record<SandboxEventStatus, StatusLook> = {
  published: { label: 'Published', tone: 'success' },
  pending: { label: 'Waiting for Kafka', tone: 'warning' },
  failed: { label: 'Gave up', tone: 'error' },
};

export const EVENTS_REFRESH_MS = 3000;

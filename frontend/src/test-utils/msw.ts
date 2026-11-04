import { setupServer } from 'msw/node';
import type { DemoConfig } from '../api/generated/portal';
import { handleGetDemoConfig } from '../api/generated/portal/msw.gen';

export const demoOff: DemoConfig = {
  enabled: false,
  turnstileSiteKey: null,
  resetHourUtc: 3,
  leaseMinutes: 120,
};

export const server = setupServer(handleGetDemoConfig({ body: demoOff }));

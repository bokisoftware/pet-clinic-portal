import { setupServer } from 'msw/node';
import type { DemoConfig, Meta } from '../api/generated';
import { handleGetDemoConfig, handleGetMeta, handleListDemoAccounts } from '../api/generated/msw.gen';

export const demoOff: DemoConfig = {
  enabled: false,
  turnstileSiteKey: null,
  resetHourUtc: 3,
  leaseMinutes: 120,
};

export const meta: Meta = {
  ownerRecordKinds: ['weight', 'medication', 'note', 'allergy'],
  appointmentDurations: [15, 30, 60],
  defaultAppointmentDuration: 30,
};

export const server = setupServer(
  handleGetDemoConfig({ body: demoOff }),
  handleGetMeta({ body: meta }),
  handleListDemoAccounts({ body: { accounts: [] } }),
);

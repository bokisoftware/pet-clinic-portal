import { setupServer } from 'msw/node';
import { AiFeature, type AiSettings, type DemoConfig, type Meta } from '../api/generated';
import { handleGetAiSettings, handleGetDemoConfig, handleGetMeta } from '../api/generated/msw.gen';

export const demoOff: DemoConfig = {
  enabled: false,
  turnstileSiteKey: null,
  resetHourUtc: 3,
  inbox: true,
  leaseMinutes: 120,
};

const meta: Meta = {
  ownerRecordKinds: ['weight', 'medication', 'note', 'allergy'],
  appointmentDurations: [15, 30, 60],
  defaultAppointmentDuration: 30,
};

const aiAllOn: AiSettings = {
  scope: 'clinic',
  canChange: true,
  features: Object.values(AiFeature).map((key) => ({ key, on: true })),
};

export const server = setupServer(
  handleGetDemoConfig({ body: demoOff }),
  handleGetMeta({ body: meta }),
  handleGetAiSettings({ body: aiAllOn }),
);

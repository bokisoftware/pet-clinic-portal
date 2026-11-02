import { Type } from '@sinclair/typebox';
import { DateTimeOut, Nullable } from './common.schema.js';

export const DemoConfigResponse = Type.Object({
  enabled: Type.Boolean(),
  turnstileSiteKey: Nullable(Type.String()),
  resetHourUtc: Type.Integer(),
  leaseMinutes: Type.Integer(),
});

export const StartDemoBody = Type.Object({
  turnstileToken: Type.Optional(Type.String({ maxLength: 4096 })),
});

export const SwitchDemoRoleBody = Type.Object({
  role: Type.Union([Type.Literal('vet'), Type.Literal('owner')]),
});

const TutorialState = Type.Union([Type.Literal('finished'), Type.Literal('skipped')]);

export const TutorialProgress = Type.Record(Type.String(), TutorialState);

export const DemoSessionResponse = Type.Object({
  clinicName: Type.String(),
  clinicSlug: Type.String(),
  expiresAt: DateTimeOut,
  resetsAt: DateTimeOut,
  aiCallsLeft: Type.Integer({ minimum: 0 }),
  aiExhausted: Type.Boolean(),
  tutorial: TutorialProgress,
});

export const TutorialParams = Type.Object({
  portal: Type.Union([Type.Literal('owner'), Type.Literal('vet'), Type.Literal('admin')]),
});

export const SaveTutorialBody = Type.Object({ state: Nullable(TutorialState) });

export const ScenarioProgressResponse = Type.Record(Type.String(), Type.Boolean());

export const SandboxEvent = Type.Object({
  id: Type.String({ format: 'uuid' }),
  type: Type.String(),
  topic: Type.String(),
  createdAt: DateTimeOut,
  status: Type.Union([Type.Literal('published'), Type.Literal('pending'), Type.Literal('failed')]),
  traceId: Nullable(Type.String()),
});

export const SandboxEventsResponse = Type.Object({ items: Type.Array(SandboxEvent) });

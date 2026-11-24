import { Type } from '@sinclair/typebox';
import { DateTimeOut, Nullable, StringEnum } from '../../common/schema.js';
import { USER_ROLES } from '../../common/vocabulary.js';
import { TUTORIAL_STATES, type UserRole } from '../../common/vocabulary.js';

export const DEMO_ROLES = ['vet', 'owner', 'admin'] as const satisfies readonly UserRole[];
export const SANDBOX_EVENT_STATUSES = ['published', 'pending', 'failed'] as const;
export const DEMO_ACCOUNT_PORTALS = ['staff', 'admin', 'owner'] as const;
export const DemoConfigResponse = Type.Object(
  {
    enabled: Type.Boolean(),
    turnstileSiteKey: Nullable(Type.String()),
    resetHourUtc: Type.Integer(),
    leaseMinutes: Type.Integer(),
  },
  { title: 'DemoConfig' },
);

export const StartDemoBody = Type.Object(
  {
    turnstileToken: Type.Optional(Type.String({ maxLength: 4096 })),
  },
  { title: 'StartDemoBody' },
);

export const SwitchDemoRoleBody = Type.Object(
  {
    role: StringEnum(DEMO_ROLES, { title: 'DemoRole' }),
  },
  { title: 'SwitchDemoRoleBody' },
);

const TutorialState = StringEnum(TUTORIAL_STATES, { title: 'TutorialState' });

export const TutorialProgress = Type.Record(Type.String(), TutorialState, { title: 'TutorialProgress' });

export const DemoSessionResponse = Type.Object(
  {
    clinicName: Type.String(),
    clinicSlug: Type.String(),
    expiresAt: DateTimeOut,
    resetsAt: DateTimeOut,
    aiCallsLeft: Type.Integer({ minimum: 0 }),
    aiExhausted: Type.Boolean(),
    tutorial: TutorialProgress,
  },
  { title: 'DemoSession' },
);

export const TutorialParams = Type.Object({
  portal: StringEnum(USER_ROLES, { title: 'Portal' }),
});

export const SaveTutorialBody = Type.Object(
  { state: Nullable(TutorialState) },
  { title: 'SaveDemoTutorialBody' },
);

export const ScenarioProgressResponse = Type.Record(Type.String(), Type.Boolean(), {
  title: 'ScenarioProgress',
});

export const SandboxEvent = Type.Object(
  {
    id: Type.String({ format: 'uuid' }),
    type: Type.String(),
    topic: Type.String(),
    createdAt: DateTimeOut,
    status: StringEnum(SANDBOX_EVENT_STATUSES, { title: 'SandboxEventStatus' }),
    traceId: Nullable(Type.String()),
  },
  { title: 'SandboxEvent' },
);

export const SandboxEventsResponse = Type.Object(
  { items: Type.Array(SandboxEvent) },
  { title: 'SandboxEventList' },
);

export const DemoAccountSchema = Type.Object(
  {
    portal: StringEnum(DEMO_ACCOUNT_PORTALS, {
      title: 'DemoAccountPortal',
      description: 'The login page that offers the account: staff (/), admin (/admin/login) or owner',
    }),
    clinicSlug: Nullable(
      Type.String({ description: 'The clinic whose owner portal offers it; null for staff and admin' }),
    ),
    label: Type.String(),
    detail: Type.String(),
    email: Type.String(),
    password: Type.String(),
  },
  { title: 'DemoAccount' },
);

export const DemoAccountListResponse = Type.Object(
  { accounts: Type.Array(DemoAccountSchema) },
  {
    title: 'DemoAccountList',
    description: 'The seeded accounts the login pages offer; empty when demo accounts are switched off',
  },
);

import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../../common/auth/password-policy.js';
import { Type } from '@sinclair/typebox';
import { ClinicSlug, Id, Nullable, StringEnum } from '../../common/schema.js';
import { DATE_ORDERS, HOUR_CYCLES, USER_ROLES, type UserRole } from '../../common/vocabulary.js';

const STAFF_ROLES = ['vet', 'admin'] as const satisfies readonly UserRole[];
export const RoleSchema = StringEnum(USER_ROLES, { title: 'Role' });

const NewPassword = Type.String({
  minLength: MIN_PASSWORD_LENGTH,
  maxLength: MAX_PASSWORD_LENGTH,
  description: 'At least 10 characters and not easy to guess: no common words, names, repeats or sequences',
});

export const RegisterBody = Type.Object(
  {
    clinicSlug: ClinicSlug,
    email: Type.String({ format: 'email', maxLength: 254 }),
    password: Type.Optional(NewPassword),
    displayName: Type.String({ minLength: 1, maxLength: 120 }),
    phone: Type.String({ minLength: 3, maxLength: 40 }),
  },
  { title: 'RegisterOwnerBody' },
);

export const LoginLinkSentResponse = Type.Object(
  { emailed: Type.Literal(true) },
  { title: 'LoginLinkSentResponse' },
);

export const SignupBody = Type.Object(
  {
    clinicName: Type.String({ minLength: 2, maxLength: 120 }),
    address: Type.String({ minLength: 1, maxLength: 200 }),
    timezone: Type.String({ minLength: 1, maxLength: 64 }),
    displayName: Type.String({ minLength: 1, maxLength: 120 }),
    email: Type.String({ format: 'email', maxLength: 254 }),
    password: Type.Optional(NewPassword),
  },
  { title: 'SignUpClinicBody' },
);

const DateOrderSchema = StringEnum(DATE_ORDERS, { title: 'DateOrder' });
const HourCycleSchema = StringEnum(HOUR_CYCLES, { title: 'HourCycle' });
const StaffRoleSchema = StringEnum(STAFF_ROLES, { title: 'StaffRole' });

export const PreferencesSchema = Type.Object(
  {
    timeZone: Nullable(Type.String()),
    dateOrder: Nullable(DateOrderSchema),
    hourCycle: Nullable(HourCycleSchema),
  },
  { title: 'Preferences' },
);

export const UpdateProfileBody = Type.Object(
  {
    displayName: Type.Optional(Type.String({ minLength: 1, maxLength: 120 })),
    phone: Type.Optional(Type.String({ minLength: 3, maxLength: 40 })),
    preferences: Type.Optional(
      Type.Object(
        {
          timeZone: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 64 }))),
          dateOrder: Type.Optional(Nullable(DateOrderSchema)),
          hourCycle: Type.Optional(Nullable(HourCycleSchema)),
        },
        { minProperties: 1, title: 'PreferencesPatch' },
      ),
    ),
  },
  { minProperties: 1, title: 'UpdateMeBody' },
);

export const ChangePasswordBody = Type.Object(
  {
    currentPassword: Type.String({ minLength: 1, maxLength: 128 }),
    newPassword: NewPassword,
  },
  { title: 'ChangePasswordBody' },
);

export const ChangeEmailBody = Type.Object(
  {
    email: Type.String({ format: 'email', maxLength: 254 }),
    currentPassword: Type.String({ minLength: 1, maxLength: 128 }),
  },
  { title: 'ChangeEmailBody' },
);

export const ActivateBody = Type.Object(
  {
    token: Type.String({ minLength: 20, maxLength: 100 }),
    password: NewPassword,
  },
  { title: 'ActivateAccountBody' },
);

export const LoginBody = Type.Object(
  {
    clinicSlug: Type.Optional(ClinicSlug),
    as: Type.Optional(StaffRoleSchema),
    email: Type.String({ format: 'email', maxLength: 254 }),
    password: Type.String({ minLength: 1, maxLength: 128 }),
  },
  { title: 'LogInBody' },
);

export const SwitchRoleBody = Type.Object(
  {
    role: StaffRoleSchema,
  },
  { title: 'SwitchRoleBody' },
);

export const MeResponse = Type.Object(
  {
    id: Id,
    email: Type.String(),
    role: RoleSchema,
    roles: Type.Array(RoleSchema),
    displayName: Type.String(),
    clinicId: Nullable(Id),
    clinicSlug: Nullable(Type.String()),
    isManager: Type.Boolean(),
    phone: Nullable(Type.String()),
    preferences: PreferencesSchema,
    demo: Type.Boolean(),
    emailVerified: Type.Boolean(),
  },
  { title: 'Me' },
);

export const AuthResponse = Type.Object(
  {
    accessToken: Type.String(),
    user: MeResponse,
  },
  { title: 'Session' },
);

export const LogoutResponse = Type.Object({ ok: Type.Literal(true) }, { title: 'LogoutResult' });

export const ForgotPasswordBody = Type.Object(
  {
    email: Type.String({ format: 'email', maxLength: 254 }),
    clinicSlug: Type.Optional(Type.String({ minLength: 1, maxLength: 80 })),
  },
  { title: 'ForgotPasswordBody' },
);

export const VerifyEmailBody = Type.Object(
  { token: Type.String({ minLength: 10, maxLength: 200 }) },
  { title: 'VerifyEmailBody' },
);

export const LoginLinkBody = Type.Object(
  { token: Type.String({ minLength: 10, maxLength: 200 }) },
  { title: 'LoginLinkBody' },
);

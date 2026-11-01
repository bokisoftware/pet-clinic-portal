import { Type } from '@sinclair/typebox'
import { Id, Nullable } from './common.schema.js'

export const RoleSchema = Type.Union([Type.Literal('owner'), Type.Literal('vet'), Type.Literal('admin')])

export const RegisterBody = Type.Object({
  clinicSlug: Type.String({ minLength: 1 }),
  email: Type.String({ format: 'email', maxLength: 254 }),
  password: Type.String({ minLength: 8, maxLength: 128 }),
  displayName: Type.String({ minLength: 1, maxLength: 120 }),
  phone: Type.String({ minLength: 3, maxLength: 40 }),
})

export const SignupBody = Type.Object({
  clinicName: Type.String({ minLength: 2, maxLength: 120 }),
  address: Type.String({ minLength: 1, maxLength: 200 }),
  timezone: Type.String({ minLength: 1, maxLength: 64 }),
  displayName: Type.String({ minLength: 1, maxLength: 120 }),
  email: Type.String({ format: 'email', maxLength: 254 }),
  password: Type.String({ minLength: 8, maxLength: 128 }),
})

const DateOrderSchema = Type.Union([Type.Literal('dmy'), Type.Literal('mdy'), Type.Literal('ymd')])
const HourCycleSchema = Type.Union([Type.Literal('h12'), Type.Literal('h23')])

export const PreferencesSchema = Type.Object({
  timeZone: Nullable(Type.String()),
  dateOrder: Nullable(DateOrderSchema),
  hourCycle: Nullable(HourCycleSchema),
})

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
        { minProperties: 1 },
      ),
    ),
  },
  { minProperties: 1 },
)

export const ChangePasswordBody = Type.Object({
  currentPassword: Type.String({ minLength: 1, maxLength: 128 }),
  newPassword: Type.String({ minLength: 8, maxLength: 128 }),
})

export const ActivateBody = Type.Object({
  token: Type.String({ minLength: 20, maxLength: 100 }),
  password: Type.String({ minLength: 8, maxLength: 128 }),
})

export const LoginBody = Type.Object({
  clinicSlug: Type.Optional(Type.String({ minLength: 1 })),
  as: Type.Optional(Type.Union([Type.Literal('vet'), Type.Literal('admin')])),
  email: Type.String({ format: 'email', maxLength: 254 }),
  password: Type.String({ minLength: 1, maxLength: 128 }),
})

export const SwitchRoleBody = Type.Object({
  role: Type.Union([Type.Literal('vet'), Type.Literal('admin')]),
})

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
  },
  { $id: 'Me' },
)

export const AuthResponse = Type.Object({
  accessToken: Type.String(),
  user: MeResponse,
})

export const LogoutResponse = Type.Object({ ok: Type.Literal(true) })

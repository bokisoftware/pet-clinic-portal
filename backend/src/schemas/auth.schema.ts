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

export const LoginBody = Type.Object({
  clinicSlug: Type.Optional(Type.String({ minLength: 1 })),
  email: Type.String({ format: 'email', maxLength: 254 }),
  password: Type.String({ minLength: 1, maxLength: 128 }),
})

export const MeResponse = Type.Object(
  {
    id: Id,
    email: Type.String(),
    role: RoleSchema,
    displayName: Type.String(),
    clinicId: Nullable(Id), // response
    clinicSlug: Nullable(Type.String()),
  },
  { $id: 'Me' },
)

export const AuthResponse = Type.Object({
  accessToken: Type.String(),
  user: MeResponse,
})

export const LogoutResponse = Type.Object({ ok: Type.Literal(true) })

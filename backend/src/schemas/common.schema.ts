import { Type, type TSchema } from '@sinclair/typebox'

export const Id = Type.String({ format: 'uuid' })

export const AdminClinicId = Type.Optional(
  Type.String({
    format: 'uuid',
    description: 'Admins only: the clinic to act on. Ignored for vets and owners.',
  }),
)

export const AdminArticleClinicId = Type.Optional(
  Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
    description: 'The clinic that owns the article, or null for an article every clinic sees.',
  }),
)
export const IdParams = Type.Object({ id: Id })
export const DateTime = Type.String({ format: 'date-time' })
export const DateTimeOut = Type.Unsafe<Date | string>({ type: 'string', format: 'date-time' })
export const DateOnly = Type.String({ format: 'date' })

export function Nullable<T extends TSchema>(schema: T) {
  return Type.Union([schema, Type.Null()])
}

export const FieldErrorSchema = Type.Object({ path: Type.String(), message: Type.String() })

export const ErrorResponse = Type.Object(
  {
    error: Type.Object({
      code: Type.String(),
      message: Type.String(),
      details: Type.Optional(Type.Array(FieldErrorSchema)),
    }),
  },
  { $id: 'ErrorResponse' },
)

export const Pagination = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 20 })),
  cursor: Type.Optional(Type.String()),
})

export const NoBody = Type.Unsafe<undefined>({ type: 'null' })

export const HealthResponse = Type.Object({
  status: Type.Literal('ok'),
  db: Type.Union([Type.Literal('ok'), Type.Literal('fail')]),
})

export function errorResponses(...statuses: number[]): Record<number, typeof ErrorResponse> {
  const out: Record<number, typeof ErrorResponse> = {}
  for (const s of statuses) out[s] = ErrorResponse
  return out
}

import { Type, type TSchema } from '@sinclair/typebox'

// Shared TypeBox building blocks (section 10). Schemas are the contract; OpenAPI is generated from them.

export const Id = Type.String({ format: 'uuid' })
export const IdParams = Type.Object({ id: Id })
/** Request side: an ISO date-time string. */
export const DateTime = Type.String({ format: 'date-time' })
/** Response side: services return Date objects; Fastify serialises them to ISO strings, OpenAPI sees a string. */
export const DateTimeOut = Type.Unsafe<Date | string>({ type: 'string', format: 'date-time' })
export const DateOnly = Type.String({ format: 'date' })

export function Nullable<T extends TSchema>(schema: T) {
  return Type.Union([schema, Type.Null()])
}

/** Field-level detail: `path` names the offending field (dotted for nested), `message` says what is wrong. */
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

/** A status without a body (304): typed as undefined so `reply.send()` skips serialisation entirely. */
export const NoBody = Type.Unsafe<undefined>({ type: 'null' })

export const HealthResponse = Type.Object({
  status: Type.Literal('ok'),
  db: Type.Union([Type.Literal('ok'), Type.Literal('fail')]),
})

/** Error responses for the statuses a route can produce; keys are HTTP status codes. */
export function errorResponses(...statuses: number[]): Record<number, typeof ErrorResponse> {
  const out: Record<number, typeof ErrorResponse> = {}
  for (const s of statuses) out[s] = ErrorResponse
  return out
}

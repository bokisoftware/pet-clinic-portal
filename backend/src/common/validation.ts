import { FormatRegistry, type Static, type TSchema } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'
import { ValidationError } from './errors.js'

// TypeBox formats used by schemas/ when validating outside Fastify (services, seed manifest).
// Fastify's AJV ships its own formats; these mirror the ones we rely on so Value.Check agrees with routes.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

if (!FormatRegistry.Has('uuid')) FormatRegistry.Set('uuid', (v) => UUID.test(v))
if (!FormatRegistry.Has('email')) FormatRegistry.Set('email', (v) => EMAIL.test(v))
if (!FormatRegistry.Has('date'))
  FormatRegistry.Set('date', (v) => DATE.test(v) && !Number.isNaN(Date.parse(v)))
if (!FormatRegistry.Has('date-time')) {
  FormatRegistry.Set('date-time', (v) => DATE_TIME.test(v) && !Number.isNaN(Date.parse(v)))
}

export type FieldError = { path: string; message: string }

/** Validation errors as `{ path, message }` pairs; the frontend shows them field by field (18.4). */
export function fieldErrors<T extends TSchema>(schema: T, value: unknown): FieldError[] {
  return [...Value.Errors(schema, value)].map((e) => ({
    path: e.path.replace(/^\//, ''),
    message: e.message,
  }))
}

/** Checks a value against a schema and throws ValidationError with field details when it does not match. */
export function parseOrThrow<T extends TSchema>(
  schema: T,
  value: unknown,
  message = 'Validation failed',
): Static<T> {
  if (Value.Check(schema, value)) return value
  throw new ValidationError(message, fieldErrors(schema, value))
}

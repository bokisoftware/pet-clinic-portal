import { FormatRegistry, type Static, type TSchema } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { dottedPath, ValidationError, type FieldError } from './errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

if (!FormatRegistry.Has('uuid')) FormatRegistry.Set('uuid', (value) => UUID.test(value));
if (!FormatRegistry.Has('email')) FormatRegistry.Set('email', (value) => EMAIL.test(value));
if (!FormatRegistry.Has('date'))
  FormatRegistry.Set('date', (value) => DATE.test(value) && !Number.isNaN(Date.parse(value)));
if (!FormatRegistry.Has('date-time')) {
  FormatRegistry.Set('date-time', (value) => DATE_TIME.test(value) && !Number.isNaN(Date.parse(value)));
}

export function fieldErrors<T extends TSchema>(schema: T, value: unknown): FieldError[] {
  return [...Value.Errors(schema, value)].map((error) => ({
    path: dottedPath(error.path),
    message: error.message,
  }));
}

export function matches<T extends TSchema>(schema: T, value: unknown): value is Static<T> {
  return Value.Check(schema, value);
}

export function parseOrThrow<T extends TSchema>(
  schema: T,
  value: unknown,
  message = 'Validation failed',
): Static<T> {
  if (Value.Check(schema, value)) return value;
  throw new ValidationError(message, fieldErrors(schema, value));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

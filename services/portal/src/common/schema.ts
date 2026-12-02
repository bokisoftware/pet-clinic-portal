import {
  Kind,
  Type,
  TypeRegistry,
  type SchemaOptions,
  type Static,
  type TObject,
  type TSchema,
  type TUnion,
  type TUnsafe,
} from '@sinclair/typebox';
import { PROBLEM_JSON } from './http/errors.js';

const STRING_ENUM = 'StringEnum';

if (!TypeRegistry.Has(STRING_ENUM)) {
  TypeRegistry.Set<{ enum: readonly string[] }>(
    STRING_ENUM,
    (schema, value) => typeof value === 'string' && schema.enum.includes(value),
  );
}

export function StringEnum<const T extends readonly string[]>(
  values: T,
  options: SchemaOptions & { title: string },
): TUnsafe<T[number]> {
  return Type.Unsafe<T[number]>({ ...options, [Kind]: STRING_ENUM, type: 'string', enum: [...values] });
}

export function EnumOf<const T extends readonly string[]>(values: T): TUnsafe<T[number]> {
  return Type.Unsafe<T[number]>({ [Kind]: STRING_ENUM, type: 'string', enum: [...values] });
}

export function KindValues<const T extends readonly string[]>(values: T): TUnsafe<T[number]> {
  return values.length === 1
    ? Type.Unsafe<T[number]>({ type: 'string', const: values[0] })
    : Type.Unsafe<T[number]>({ [Kind]: STRING_ENUM, type: 'string', enum: [...values] });
}

export function KindUnion<const T extends TObject[]>(
  title: string,
  variants: [...T],
): TUnsafe<Static<TUnion<T>>> {
  return Type.Unsafe<Static<TUnion<T>>>({
    title,
    type: 'object',
    oneOf: variants,
    discriminator: { propertyName: 'kind' },
  });
}

export const Id = Type.String({ format: 'uuid' });

export const AdminClinicId = Type.Optional(
  Type.String({
    format: 'uuid',
    description: 'Admins only: the clinic to act on. Ignored for vets and owners.',
  }),
);

export const AdminArticleClinicId = Type.Optional(
  Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
    description: 'The clinic that owns the article, or null for an article every clinic sees.',
  }),
);
export const IdParams = Type.Object({ id: Id });
export const ClinicSlug = Type.String({ minLength: 1, maxLength: 60 });
export const DateTime = Type.String({ format: 'date-time' });
export const DateTimeOut = Type.Unsafe<Date | string>({ type: 'string', format: 'date-time' });
export const DateOnly = Type.String({ format: 'date' });

export function Nullable<T extends TSchema>(schema: T) {
  return Type.Union([schema, Type.Null()]);
}

const FieldErrorSchema = Type.Object(
  { path: Type.String(), message: Type.String() },
  { title: 'FieldError' },
);

const ProblemDetails = Type.Object(
  {
    type: Type.String(),
    title: Type.String(),
    status: Type.Integer(),
    detail: Type.String(),
    code: Type.String(),
    errors: Type.Optional(Type.Array(FieldErrorSchema)),
  },
  { title: 'ProblemDetails' },
);

const problemResponse = {
  description: 'Problem',
  content: { [PROBLEM_JSON]: { schema: ProblemDetails } },
};

export const NoBody = Type.Unsafe<undefined>({ type: 'null' });

export const HealthResponse = Type.Object(
  {
    status: StringEnum(['ok', 'fail'], { title: 'HealthStatus' }),
    db: StringEnum(['ok', 'fail'], { title: 'DatabaseHealth' }),
  },
  { title: 'Health' },
);

export const secured = { security: [{ bearerAuth: [] }] };

export function errorResponses(...statuses: number[]): Record<number, typeof problemResponse> {
  return Object.fromEntries(statuses.map((status) => [status, problemResponse]));
}

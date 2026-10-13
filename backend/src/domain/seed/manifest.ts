import { readFileSync } from 'node:fs'
import { Type, type Static } from '@sinclair/typebox'
import { parseOrThrow } from '../../common/validation.js'

// Typed access to manifest.json: fixed ids + credentials, the single source of truth (section 16.1).

const Id = Type.String({ format: 'uuid' })

const ManifestSchema = Type.Object({
  password: Type.String({ minLength: 8 }),
  idScheme: Type.String(),
  clinics: Type.Record(
    Type.String(),
    Type.Object({ id: Id, slug: Type.String(), name: Type.String(), timezone: Type.String() }),
  ),
  users: Type.Record(
    Type.String(),
    Type.Object({
      id: Id,
      email: Type.String({ format: 'email' }),
      role: Type.Union([Type.Literal('owner'), Type.Literal('vet'), Type.Literal('admin')]),
      clinic: Type.Union([Type.String(), Type.Null()]),
      displayName: Type.String(),
      expectedUnread: Type.Integer({ minimum: 0 }),
    }),
  ),
  owners: Type.Record(Type.String(), Type.Object({ id: Id, user: Type.String() })),
  pets: Type.Record(
    Type.String(),
    Type.Object({ id: Id, name: Type.String(), owner: Type.String(), clinic: Type.String() }),
  ),
  records: Type.Record(Type.String(), Id),
  appointments: Type.Record(Type.String(), Id),
  knowledgeArticles: Type.Record(Type.String(), Id),
  notifications: Type.Record(Type.String(), Id),
})

export type Manifest = Static<typeof ManifestSchema>

/** Loads and validates manifest.json next to this file (works from src/ and dist/). */
export function loadManifest(): Manifest {
  const raw: unknown = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf8'))
  return parseOrThrow(ManifestSchema, raw, 'manifest.json is invalid')
}

/** Looks up a manifest entry or throws a readable error naming the missing key. */
export function must<T>(table: Record<string, T>, key: string, tableName: string): T {
  const value = table[key]
  if (value === undefined) throw new Error(`manifest: ${tableName}.${key} is missing`)
  return value
}

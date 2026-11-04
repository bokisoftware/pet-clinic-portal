import { isDeepStrictEqual } from 'node:util';

const COMPONENTS = '#/components/schemas/';

type Json = unknown;

function isRecord(value: Json): value is Record<string, Json> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function withoutDescription(schema: Json): Json {
  if (!isRecord(schema)) return schema;
  const { description: _description, ...rest } = schema;
  return rest;
}

function hoist(node: Json, found: Record<string, Json>): Json {
  if (Array.isArray(node)) return node.map((item) => hoist(item, found));
  if (!isRecord(node)) return node;
  for (const key of Object.keys(node)) node[key] = hoist(node[key], found);
  const name = node['title'];
  if (typeof name !== 'string') return node;
  const { title: _title, ...schema } = node;
  const existing = found[name];
  if (
    existing !== undefined &&
    !isDeepStrictEqual(withoutDescription(existing), withoutDescription(schema))
  ) {
    throw new Error(`Two different schemas are named ${name}`);
  }
  if (existing === undefined || 'description' in schema) found[name] = schema;
  return { $ref: `${COMPONENTS}${name}` };
}

export function hoistNamedSchemas<T extends object>(document: T): T {
  const found: Record<string, Json> = {};
  for (const key of Object.keys(document)) {
    if (key !== 'info') Reflect.set(document, key, hoist(Reflect.get(document, key), found));
  }
  const current: Json = Reflect.get(document, 'components');
  const components = isRecord(current) ? current : {};
  const known = isRecord(components['schemas']) ? components['schemas'] : {};
  const merged: Record<string, Json> = { ...known, ...found };
  const schemas: Record<string, Json> = {};
  for (const name of Object.keys(merged).sort()) schemas[name] = merged[name];
  components['schemas'] = schemas;
  Reflect.set(document, 'components', components);
  return document;
}

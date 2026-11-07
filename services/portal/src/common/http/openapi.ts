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

function kindValues(schema: Json, property: string): string[] {
  if (!isRecord(schema) || !isRecord(schema['properties'])) return [];
  const kind = schema['properties'][property];
  if (!isRecord(kind)) return [];
  if (typeof kind['const'] === 'string') return [kind['const']];
  return Array.isArray(kind['enum'])
    ? kind['enum'].filter((value): value is string => typeof value === 'string')
    : [];
}

function mapDiscriminators(schemas: Record<string, Json>): void {
  for (const schema of Object.values(schemas)) {
    if (!isRecord(schema) || !Array.isArray(schema['oneOf']) || !isRecord(schema['discriminator'])) continue;
    const discriminator = schema['discriminator'];
    const property = discriminator['propertyName'];
    if (typeof property !== 'string') continue;
    const mapping: Record<string, string> = {};
    for (const variant of schema['oneOf']) {
      const ref = isRecord(variant) ? variant['$ref'] : undefined;
      if (typeof ref !== 'string') continue;
      for (const value of kindValues(schemas[ref.slice(COMPONENTS.length)], property)) mapping[value] = ref;
    }
    discriminator['mapping'] = mapping;
  }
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
  mapDiscriminators(schemas);
  components['schemas'] = schemas;
  Reflect.set(document, 'components', components);
  return document;
}

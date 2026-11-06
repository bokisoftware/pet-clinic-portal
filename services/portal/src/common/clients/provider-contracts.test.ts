import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InvoicePage, RevenueSummary } from './billing-client.js';
import { Retention, WeeklyAnomalies } from './insights-client.js';

type JsonSchema = {
  $ref?: string;
  type?: string | string[];
  const?: unknown;
  enum?: unknown[];
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
};
type OpenApi = {
  paths: Record<
    string,
    Record<string, { responses: Record<string, { content: Record<string, { schema: JsonSchema }> }> }>
  >;
  components: { schemas: Record<string, JsonSchema> };
};

function document(service: string): OpenApi {
  return JSON.parse(
    readFileSync(new URL(`../../../../${service}/openapi.json`, import.meta.url), 'utf8'),
  ) as OpenApi;
}

function responseOf(doc: OpenApi, path: string): JsonSchema {
  const content = doc.paths[path]?.['get']?.responses['200']?.content ?? {};
  const schema = Object.values(content)[0]?.schema;
  if (!schema) throw new Error(`no 200 response documented for GET ${path}`);
  return schema;
}

function resolve(doc: OpenApi, schema: JsonSchema): JsonSchema {
  let current = schema;
  while (current.$ref) {
    const target = doc.components.schemas[current.$ref.split('/').at(-1) ?? ''];
    if (!target) throw new Error(`unresolved ${current.$ref}`);
    current = target;
  }
  return current;
}

function typesOf(doc: OpenApi, schema: JsonSchema): Set<string> {
  const resolved = resolve(doc, schema);
  const alternatives = resolved.anyOf ?? resolved.oneOf;
  if (alternatives) return new Set(alternatives.flatMap((alternative) => [...typesOf(doc, alternative)]));
  if (resolved.const !== undefined) return new Set([typeof resolved.const]);
  const types = Array.isArray(resolved.type) ? resolved.type : resolved.type ? [resolved.type] : ['string'];
  return new Set(types.map((type) => (type === 'integer' ? 'number' : type)));
}

function valuesOf(doc: OpenApi, schema: JsonSchema): unknown[] | null {
  const resolved = resolve(doc, schema);
  if (resolved.enum) return resolved.enum;
  if (resolved.const !== undefined) return [resolved.const];
  const alternatives = resolved.anyOf ?? resolved.oneOf;
  if (alternatives?.every((alternative) => resolve(doc, alternative).const !== undefined)) {
    return alternatives.map((alternative) => resolve(doc, alternative).const);
  }
  return null;
}

function mismatches(doc: OpenApi, client: JsonSchema, provider: JsonSchema, path: string): string[] {
  const served = resolve(doc, provider);
  if (client.properties) {
    if (!served.properties) return [`${path}: the provider sends no object`];
    return Object.entries(client.properties).flatMap(([name, schema]) => {
      const field = served.properties?.[name];
      if (!field) return [`${path}.${name}: not in the provider's response`];
      const missingRequired = client.required?.includes(name) && !served.required?.includes(name);
      return [
        ...(missingRequired ? [`${path}.${name}: required here, optional at the provider`] : []),
        ...mismatches(doc, schema, field, `${path}.${name}`),
      ];
    });
  }
  if (client.items) {
    if (!served.items) return [`${path}: the provider sends no array`];
    return mismatches(doc, client.items, served.items, `${path}[]`);
  }
  const accepted = typesOf(doc, client);
  const sent = typesOf(doc, served);
  const wrongType = [...sent].filter((type) => !accepted.has(type));
  if (wrongType.length > 0) return [`${path}: the provider sends ${wrongType.join(', ')}`];
  const allowed = valuesOf(doc, client);
  const values = valuesOf(doc, served);
  if (allowed && !values) return [`${path}: the provider sends any value, not a fixed list`];
  const unknown = allowed && values ? values.filter((value) => !allowed.includes(value)) : [];
  return unknown.length > 0 ? [`${path}: the provider also sends ${unknown.join(', ')}`] : [];
}

const cases: { service: string; path: string; schema: JsonSchema }[] = [
  { service: 'billing', path: '/api/billing/invoices', schema: InvoicePage },
  { service: 'billing', path: '/api/billing/summary', schema: RevenueSummary },
  { service: 'insights', path: '/api/insights/clinics/{clinic_id}/retention', schema: Retention },
  {
    service: 'insights',
    path: '/api/insights/clinics/{clinic_id}/weekly-anomalies',
    schema: WeeklyAnomalies,
  },
];

describe('what the api reads from billing and insights', () => {
  it.each(cases)('fits the response $service documents for GET $path', ({ service, path, schema }) => {
    const doc = document(service);
    expect(mismatches(doc, schema, responseOf(doc, path), path)).toEqual([]);
  });

  it('notices a field the provider does not send', () => {
    const doc = document('billing');
    const extra = { properties: { items: { items: { properties: { notSent: { type: 'string' } } } } } };
    expect(mismatches(doc, extra, responseOf(doc, '/api/billing/invoices'), 'x')).toEqual([
      "x.items[].notSent: not in the provider's response",
    ]);
  });
});

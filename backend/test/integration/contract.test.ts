import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { seedAll, seedPet } from '../helpers/seed.js';

type Operation = { operationId?: string };
type OpenApi = {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, { enum?: string[] }> };
};

describe('the contract the web app is generated from', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  it('names every operation with a unique camelCase operationId', async () => {
    const document: OpenApi = (await app.inject({ method: 'GET', url: '/api/docs/json' })).json();
    const ids = Object.values(document.paths).flatMap((methods) =>
      Object.values(methods).map((operation) => operation.operationId),
    );
    expect(ids.length).toBeGreaterThan(90);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-zA-Z]+$/);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(['listPets', 'getPet', 'createAppointment', 'getMeta']));
  });

  it('serves enums and reused objects as named component schemas', async () => {
    const document: OpenApi = (await app.inject({ method: 'GET', url: '/api/docs/json' })).json();
    const schemas = document.components.schemas;
    expect(schemas['PetSpecies']?.enum).toEqual(['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other']);
    expect(schemas['AppointmentStatus']?.enum).toContain('no_show');
    expect(schemas['RecordKind']?.enum).toContain('allergy');
    expect(Object.keys(schemas)).toEqual(expect.arrayContaining(['Pet', 'Appointment', 'PetRecord', 'Meta']));
    expect(JSON.stringify(document.paths)).not.toMatch(/"anyOf":\[\{"type":"string","enum":\["/);
  });

  it('GET /meta: the record kinds an owner may add and the appointment lengths', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/meta' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      ownerRecordKinds: ['weight', 'medication', 'note', 'allergy'],
      appointmentDurations: [15, 30, 60],
      defaultAppointmentDuration: 30,
    });
  });

  it('records say whether they can be explained', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${seedPet('max').id}/records`,
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(200);
    const records: { kind: string; explainable: boolean }[] = res.json();
    expect(records.length).toBeGreaterThan(0);
    for (const record of records) {
      expect(record.explainable, record.kind).toBe(['lab', 'imaging', 'visit'].includes(record.kind));
    }
  });
});

describe('GET /demo/accounts', () => {
  async function accounts(patch: { enabled: boolean; admin: boolean }) {
    const app = await buildTestApp({}, { demoAccounts: patch });
    try {
      const res = await app.inject({ method: 'GET', url: '/api/v1/demo/accounts' });
      expect(res.statusCode).toBe(200);
      const body: { accounts: { email: string; portal: string; password: string }[] } = res.json();
      return body.accounts;
    } finally {
      await app.close();
    }
  }

  it('lists the seeded accounts with their password when demo accounts are on', async () => {
    const list = await accounts({ enabled: true, admin: false });
    expect(list.map((a) => a.portal)).not.toContain('admin');
    expect(list).toContainEqual(
      expect.objectContaining({ email: 'mia.walker@test.com', portal: 'owner', password: 'Passw0rd!' }),
    );
    expect((await accounts({ enabled: true, admin: true })).map((a) => a.email)).toContain('admin@test.com');
  });

  it('lists none when demo accounts are off', async () => {
    expect(await accounts({ enabled: false, admin: true })).toEqual([]);
  });
});

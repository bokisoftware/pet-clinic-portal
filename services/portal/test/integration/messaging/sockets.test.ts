import type { AddressInfo } from 'node:net';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sweepDemoSockets } from '../../../src/common/realtime/socket.plugin.js';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp, testConfig } from '../../helpers/app.js';
import { authHeader, tokenFor } from '../../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedUser } from '../../helpers/seed.js';

function waitFor<T>(socket: Socket, event: string, ms = 2000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for ${event}`)), ms);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('Socket.IO notifications', () => {
  let app: FastifyInstance;
  let baseUrl: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    app = await buildTestApp();
    await app.listen({ port: 0, host: '127.0.0.1' });
    const address = app.server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });
  afterAll(async () => {
    for (const s of sockets) s.disconnect();
    await app.close();
  });
  beforeEach(async () => {
    await app.deps.services.demo.idle();
    await seedAll(app.deps.db);
  });

  function client(token: string | undefined): Socket {
    const socket = connect(baseUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      auth: { token },
      reconnection: false,
    });
    sockets.push(socket);
    return socket;
  }

  it('a vet receives notification:new with kind appointment.requested when an owner books', async () => {
    const vetSocket = client(tokenFor(app, 'benCarter'));
    await waitFor(vetSocket, 'connect');
    const received = waitFor<{ notification: { kind: string; recipientUserId: string } }>(
      vetSocket,
      'notification:new',
    );
    const count = waitFor<{ count: number }>(vetSocket, 'notification:unread-count');

    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 7);
    while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/appointments',
      payload: {
        petId: manifest().pets['max']!.id,
        vetUserId: seedUser('benCarter').id,
        startsAt: `${d.toISOString().slice(0, 10)}T10:00:00.000Z`,
        durationMinutes: 30,
        reason: 'Check',
      },
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(201);
    const payload = await received;
    expect(payload.notification).toMatchObject({
      kind: 'appointment.requested',
      recipientUserId: seedUser('benCarter').id,
    });
    expect((await count).count).toBe(1);
  });

  it('a client with a bad token is refused; a client without a token is refused', async () => {
    const bad = client('not-a-token');
    const err = await waitFor<Error>(bad, 'connect_error');
    expect(err.message).toMatch(/Invalid or expired token|unauthorized/i);
    const none = client(undefined);
    const err2 = await waitFor<Error>(none, 'connect_error');
    expect(err2.message).toMatch(/Missing token|unauthorized/i);
  });

  it("pushes go to the recipient only: another vet's socket stays silent", async () => {
    const ann = client(tokenFor(app, 'annJames'));
    await waitFor(ann, 'connect');
    let annGotNew = false;
    ann.on('notification:new', () => {
      annGotNew = true;
    });
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/notifications/read-all`,
      headers: authHeader(app, 'benCarter'),
    });
    expect(res.statusCode).toBe(200);
    await new Promise((r) => setTimeout(r, 300));
    expect(annGotNew).toBe(false);
  });
});

describe('Socket.IO in the public demo', () => {
  let app: FastifyInstance;
  let baseUrl: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    app = await buildTestApp({}, { demo: { ...testConfig().demo, enabled: true, sessionsPerIpHour: 50 } });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const address = app.server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });
  afterAll(async () => {
    for (const s of sockets) s.disconnect();
    await app.close();
  });
  beforeEach(async () => {
    await app.deps.services.demo.idle();
    await seedAll(app.deps.db);
    await app.deps.db.insert(schema.demoSandboxes).values({
      clinicId: seedClinic('northPaws').id,
      vetUserId: seedUser('benCarter').id,
      ownerUserId: seedUser('miaWalker').id,
    });
    app.activeUsers.clear();
  });

  function client(token: string): Socket {
    const socket = connect(baseUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      auth: { token },
      reconnection: false,
    });
    sockets.push(socket);
    return socket;
  }

  async function startDemo(): Promise<string> {
    const res = await app.inject({ method: 'POST', url: '/api/v1/demo/start', payload: {} });
    expect(res.statusCode).toBe(201);
    return res.json<{ accessToken: string }>().accessToken;
  }

  it('drops the demo sockets when the visitor ends the session and refuses them afterwards', async () => {
    const token = await startDemo();
    const socket = client(token);
    await waitFor(socket, 'connect');
    const dropped = waitFor(socket, 'disconnect');
    await app.inject({
      method: 'POST',
      url: '/api/v1/demo/end',
      headers: { authorization: `Bearer ${token}` },
    });
    await dropped;
    const again = client(token);
    const refused = await waitFor<Error>(again, 'connect_error');
    expect(refused.message).toBe('The demo session has ended');
  });

  it('drops the demo sockets of a session whose lease ran out', async () => {
    const token = await startDemo();
    const socket = client(token);
    await waitFor(socket, 'connect');
    const dropped = waitFor(socket, 'disconnect');
    await app.deps.db.execute(sql`update demo_sessions set expires_at = now() - interval '1 second'`);
    await sweepDemoSockets(app.io, (sessionId) => app.deps.services.demo.isOpen(sessionId));
    await dropped;
  });

  it('keeps the sockets of a live demo session', async () => {
    const socket = client(await startDemo());
    await waitFor(socket, 'connect');
    await sweepDemoSockets(app.io, (sessionId) => app.deps.services.demo.isOpen(sessionId));
    expect(socket.connected).toBe(true);
  });
});

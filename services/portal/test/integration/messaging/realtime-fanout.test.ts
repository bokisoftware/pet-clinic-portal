import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app.js';
import { testConfig } from '../../helpers/app.js';
import { tokenFor } from '../../helpers/auth.js';
import { seedAll, seedUser } from '../../helpers/seed.js';

function waitFor<T>(socket: Socket, event: string, ms = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for ${event}`)), ms);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

async function listening(): Promise<{ app: FastifyInstance; url: string }> {
  const app = await buildApp({ config: testConfig(), realtimeFanout: true });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const address = app.server.address() as AddressInfo;
  return { app, url: `http://127.0.0.1:${address.port}` };
}

describe('real-time fan-out across api instances', () => {
  let first: { app: FastifyInstance; url: string };
  let second: { app: FastifyInstance; url: string };
  const sockets: Socket[] = [];

  beforeAll(async () => {
    first = await listening();
    second = await listening();
    await seedAll(first.app.deps.db);
  });
  afterAll(async () => {
    for (const socket of sockets) socket.disconnect();
    await first.app.close();
    await second.app.close();
  });

  it('an event raised on one instance reaches a browser connected to the other, small or large', async () => {
    const socket = connect(second.url, {
      path: '/socket.io',
      transports: ['websocket'],
      auth: { token: tokenFor(second.app, 'benCarter') },
      reconnection: false,
    });
    sockets.push(socket);
    await waitFor(socket, 'connect');
    await new Promise((resolve) => setTimeout(resolve, 300));

    const small = waitFor<{ count: number }>(socket, 'notification:unread-count');
    first.app.io.to(`user:${seedUser('benCarter').id}`).emit('notification:unread-count', { count: 7 });
    expect(await small).toEqual({ count: 7 });

    const text = 'x'.repeat(20_000);
    const large = waitFor<{ text: string }>(socket, 'message:new');
    first.app.io.to(`user:${seedUser('benCarter').id}`).emit('message:new', { text });
    expect((await large).text).toHaveLength(text.length);
  });
});

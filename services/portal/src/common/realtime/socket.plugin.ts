import { createAdapter } from '@socket.io/postgres-adapter';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import pg from 'pg';
import { Server } from 'socket.io';
import { verifyToken, type JwtUser } from '../auth/auth.js';
import type { JwtConfig } from '../config.js';
import { MINUTE_MS } from '../time.js';

declare module 'fastify' {
  interface FastifyInstance {
    io: Server;
  }
}

type SocketData = { user: JwtUser };
type DemoOpen = (sessionId: string) => Promise<boolean>;
export type SocketPluginOptions = {
  jwt: JwtConfig;
  fanoutDatabaseUrl?: string | undefined;
  demoOpen?: DemoOpen;
  demoSweepMs?: number;
};

export const FANOUT_TABLE = 'socket_io_attachments';
const FANOUT_POOL_SIZE = 2;
const DEMO_ROOM_PREFIX = 'demo:';

export function demoRoom(sessionId: string): string {
  return `${DEMO_ROOM_PREFIX}${sessionId}`;
}

export async function sweepDemoSockets(io: Server, demoOpen: DemoOpen): Promise<void> {
  const sessions = [...io.of('/').adapter.rooms.keys()]
    .filter((room) => room.startsWith(DEMO_ROOM_PREFIX))
    .map((room) => room.slice(DEMO_ROOM_PREFIX.length));
  for (const sessionId of sessions) {
    const open = await demoOpen(sessionId).catch(() => true);
    if (!open) io.in(demoRoom(sessionId)).disconnectSockets(true);
  }
}

export const socketPlugin = fp<SocketPluginOptions>(
  async (app: FastifyInstance, opts: SocketPluginOptions) => {
    const io = new Server<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>(
      app.server,
      {
        path: '/socket.io',
        serveClient: false,
      },
    );
    const demoOpen = opts.demoOpen;

    const fanoutPool = opts.fanoutDatabaseUrl
      ? new pg.Pool({ connectionString: opts.fanoutDatabaseUrl, max: FANOUT_POOL_SIZE })
      : null;
    if (fanoutPool) {
      fanoutPool.on('error', (err) => app.log.warn({ err }, 'socket fan-out connection lost; it reconnects'));
      io.adapter(createAdapter(fanoutPool, { tableName: FANOUT_TABLE }));
    }

    io.use((socket, next) => {
      let user: JwtUser;
      try {
        const token: unknown = socket.handshake.auth['token'];
        user = verifyToken(opts.jwt.secret, typeof token === 'string' ? token : undefined);
      } catch (err) {
        next(err instanceof Error ? err : new Error('unauthorized'));
        return;
      }
      const demo = user.demo;
      const checks = Promise.all([
        app.activeUsers.isActive(user.sub, user.ver ?? 0),
        demo === undefined || demoOpen === undefined ? true : demoOpen(demo),
      ]);
      checks.then(
        ([active, open]) => {
          if (!active) return next(new Error('Account is not active'));
          if (!open) return next(new Error('The demo session has ended'));
          socket.data.user = user;
          next();
        },
        (err: unknown) => next(err instanceof Error ? err : new Error('unauthorized')),
      );
    });

    io.on('connection', (socket) => {
      void socket.join(`user:${socket.data.user.sub}`);
      const demo = socket.data.user.demo;
      if (demo !== undefined) void socket.join(demoRoom(demo));
    });

    const sweep =
      demoOpen === undefined
        ? undefined
        : setInterval(() => {
            void sweepDemoSockets(io, demoOpen).catch((err: unknown) => {
              app.log.warn({ err }, 'demo socket sweep failed');
            });
          }, opts.demoSweepMs ?? MINUTE_MS);
    sweep?.unref();

    app.decorate('io', io);
    app.addHook('onClose', async () => {
      if (sweep !== undefined) clearInterval(sweep);
      await io.close();
      await fanoutPool?.end();
    });
  },
  { name: 'socket-plugin' },
);

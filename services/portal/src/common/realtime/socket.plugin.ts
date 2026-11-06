import { createAdapter } from '@socket.io/postgres-adapter';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import pg from 'pg';
import { Server } from 'socket.io';
import { verifyToken, type JwtUser } from '../auth/auth.js';
import type { JwtConfig } from '../config.js';

declare module 'fastify' {
  interface FastifyInstance {
    io: Server;
  }
}

type SocketData = { user: JwtUser };

export type SocketPluginOptions = { jwt: JwtConfig; fanoutDatabaseUrl?: string | undefined };

export const FANOUT_TABLE = 'socket_io_attachments';
const FANOUT_POOL_SIZE = 2;

export const socketPlugin = fp<SocketPluginOptions>(
  async (app: FastifyInstance, opts: SocketPluginOptions) => {
    const io = new Server<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>(
      app.server,
      {
        path: '/socket.io',
        serveClient: false,
      },
    );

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
      app.activeUsers.isActive(user.sub, user.ver ?? 0).then(
        (active) => {
          if (!active) return next(new Error('Account is not active'));
          socket.data.user = user;
          next();
        },
        (err: unknown) => next(err instanceof Error ? err : new Error('unauthorized')),
      );
    });

    io.on('connection', (socket) => {
      void socket.join(`user:${socket.data.user.sub}`);
    });

    app.decorate('io', io);
    app.addHook('onClose', async () => {
      await io.close();
      await fanoutPool?.end();
    });
  },
  { name: 'socket-plugin' },
);

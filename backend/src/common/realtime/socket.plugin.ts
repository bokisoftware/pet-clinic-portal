import type { FastifyInstance } from 'fastify'
import fp from 'fastify-plugin'
import { Server } from 'socket.io'
import { verifyToken, type JwtUser } from '../auth.js'
import type { JwtConfig } from '../config.js'

// Section 12.2: one namespace, one room per user, JWT in the handshake, push-only.

declare module 'fastify' {
  interface FastifyInstance {
    io: Server
  }
}

type SocketData = { user: JwtUser }

export const socketPlugin = fp<{ jwt: JwtConfig }>(
  async (app: FastifyInstance, opts: { jwt: JwtConfig }) => {
    const io = new Server<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>(
      app.server,
      {
        path: '/socket.io',
        serveClient: false,
      },
    )

    io.use((socket, next) => {
      try {
        const token: unknown = socket.handshake.auth['token']
        socket.data.user = verifyToken(opts.jwt.secret, typeof token === 'string' ? token : undefined)
        next()
      } catch (err) {
        next(err instanceof Error ? err : new Error('unauthorized'))
      }
    })

    io.on('connection', (socket) => {
      void socket.join(`user:${socket.data.user.sub}`)
    })

    app.decorate('io', io)
    app.addHook('onClose', async () => {
      await io.close()
    })
  },
  { name: 'socket-plugin' },
)

import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { TokenService } from './auth.js'
import { clientIp } from './client-ip.js'
import { ForbiddenError, UnauthorizedError } from './errors.js'
import { ipGroup } from './ip-group.js'
import { currentContext, runInContext } from './request-context.js'

export type DemoGuardOptions = {
  tokens: TokenService
  isLive: (sessionId: string) => Promise<boolean>
  ipSalt: string
  trustCloudflare: boolean
}

export const AI_FALLBACK_HEADER = 'x-ai-fallback'

const BLOCKED_FOR_DEMO = new Set([
  'POST /api/v1/me/password',
  'POST /api/v1/auth/role',
  'POST /api/v1/clinics',
  'POST /api/v1/clinics/:id/deactivate',
  'POST /api/v1/clinics/:id/staff/:userId/deactivate',
])

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization
  return header?.startsWith('Bearer ') ? header.slice(7) : undefined
}

function changesManagers(request: FastifyRequest): boolean {
  const body = request.body
  return (
    request.method === 'PATCH' &&
    request.routeOptions.url === '/api/v1/clinics/:id/staff/:userId' &&
    typeof body === 'object' &&
    body !== null &&
    'isManager' in body
  )
}

export function registerDemoGuard(app: FastifyInstance, options: DemoGuardOptions): void {
  app.addHook('onRequest', (request, _reply, done) => {
    let demoSessionId: string | null = null
    const token = bearer(request)
    if (token !== undefined)
      try {
        demoSessionId = options.tokens.verifyAccess(token).demo ?? null
      } catch {
        demoSessionId = null
      }
    const group = ipGroup(clientIp(request, options.trustCloudflare), options.ipSalt)
    runInContext({ demoSessionId, ipGroup: group, aiFallback: false }, done)
  })

  app.addHook('preHandler', async (request) => {
    const sessionId = currentContext()?.demoSessionId
    if (!sessionId) return
    if (!(await options.isLive(sessionId)))
      throw new UnauthorizedError('Your demo session has ended. Start a new one.')
    if (BLOCKED_FOR_DEMO.has(`${request.method} ${request.routeOptions.url}`) || changesManagers(request))
      throw new ForbiddenError('This is switched off in the demo so the sandbox keeps working for you.')
  })

  app.addHook('onSend', async (_request, reply, payload) => {
    if (currentContext()?.aiFallback) reply.header(AI_FALLBACK_HEADER, 'budget')
    return payload
  })
}

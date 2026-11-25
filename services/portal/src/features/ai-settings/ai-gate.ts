import type { FastifyInstance } from 'fastify';
import type { AiRouteFeature } from '../../common/ai/features.js';
import { bearerToken, type JwtUser, type TokenService } from '../../common/auth/auth.js';
import type { AiSettingsService } from './ai-settings.service.js';

export type AiGateOptions = { tokens: TokenService; settings: AiSettingsService };

function caller(tokens: TokenService, authorization: string | undefined): JwtUser | undefined {
  const token = bearerToken(authorization);
  if (token === undefined) return undefined;
  try {
    return tokens.verifyAccess(token);
  } catch {
    return undefined;
  }
}

function featureFor(route: AiRouteFeature, user: JwtUser) {
  return typeof route === 'string' ? route : route[user.role];
}

export function registerAiGate(app: FastifyInstance, { tokens, settings }: AiGateOptions): void {
  app.addHook('preHandler', async (request) => {
    const route = request.routeOptions.config.ai;
    if (route === undefined) return;
    const user = caller(tokens, request.headers.authorization);
    if (user === undefined) return;
    const feature = featureFor(route, user);
    if (feature !== undefined) await settings.assertOn(user, feature);
  });
}

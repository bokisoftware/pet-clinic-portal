import { type FastifyPluginAsyncTypebox, Type } from '@fastify/type-provider-typebox';
import { REFRESH_COOKIE, refreshCookieOptions, type RefreshCookie } from '../../common/auth/auth.js';
import { errorResponses } from '../../common/schema.js';
import type { ProviderSignInService } from './provider-sign-in.service.js';

const PENDING_COOKIE = 'pp_signin';
const PENDING_SECONDS = 600;

const ProvidersResponse = Type.Array(
  Type.Object({ id: Type.String(), label: Type.String() }, { title: 'SignInProvider' }),
);

const ProviderParams = Type.Object({ provider: Type.String({ minLength: 1, maxLength: 20 }) });

export function signInController(
  service: ProviderSignInService,
  cookie: RefreshCookie,
): FastifyPluginAsyncTypebox {
  const refreshCookie = refreshCookieOptions(cookie.secure);
  const pendingCookie = { ...refreshCookie, path: '/api/v1/auth/sign-in' };

  return async (app) => {
    app.get(
      '/auth/sign-in/providers',
      {
        schema: {
          operationId: 'listSignInProviders',
          tags: ['auth'],
          summary: 'The sign-in providers that are set up (Google, Microsoft); empty when none are',
          response: { 200: ProvidersResponse },
        },
      },
      async () => service.providers(),
    );

    app.get(
      '/auth/sign-in/:provider',
      {
        schema: {
          operationId: 'startSignIn',
          tags: ['auth'],
          summary: 'Send the browser to the provider to sign in; it comes back to the callback',
          params: ProviderParams,
          querystring: Type.Object({ clinic: Type.Optional(Type.String({ maxLength: 64 })) }),
          response: { 302: Type.Null(), ...errorResponses(404) },
        },
      },
      async (request, reply) => {
        const started = await service.start(request.params.provider, request.query.clinic);
        if (!started) return reply.callNotFound();
        reply.setCookie(PENDING_COOKIE, started.pending, { ...pendingCookie, maxAge: PENDING_SECONDS });
        return reply.redirect(started.url);
      },
    );

    app.get(
      '/auth/sign-in/:provider/callback',
      {
        schema: {
          operationId: 'finishSignIn',
          tags: ['auth'],
          summary:
            'Where the provider sends the browser back; logs an existing account in and returns to the app',
          params: ProviderParams,
          response: { 302: Type.Null() },
        },
      },
      async (request, reply) => {
        const finished = await service.finish({
          providerId: request.params.provider,
          callbackUrl: request.url,
          pending: request.cookies[PENDING_COOKIE],
        });
        reply.clearCookie(PENDING_COOKIE, pendingCookie);
        if (finished.session)
          reply.setCookie(REFRESH_COOKIE, finished.session.refreshToken, {
            ...refreshCookie,
            maxAge: cookie.maxAgeSeconds,
          });
        return reply.redirect(finished.redirect);
      },
    );
  };
}

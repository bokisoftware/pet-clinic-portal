import { type FastifyPluginAsyncTypebox, type Static, Type } from '@fastify/type-provider-typebox';
import { Value } from '@sinclair/typebox/value';
import type { FastifyReply } from 'fastify';
import { REFRESH_COOKIE, refreshCookieOptions, type RefreshCookie } from '../../common/auth/auth.js';
import { errorResponses } from '../../common/schema.js';
import type { AuthService } from './auth.service.js';
import type { SignInProvider } from './sign-in-providers.js';

const PENDING_COOKIE = 'pp_signin';
const PENDING_SECONDS = 600;
const CLINIC_SLUG = /^[a-z0-9-]{1,64}$/;

export type SignInOptions = {
  providers: SignInProvider[];
  publicBaseUrl: string;
  cookie: RefreshCookie;
};

const ProvidersResponse = Type.Array(
  Type.Object({ id: Type.String(), label: Type.String() }, { title: 'SignInProvider' }),
);

const ProviderParams = Type.Object({ provider: Type.String({ minLength: 1, maxLength: 20 }) });

const PendingSchema = Type.Object({
  provider: Type.String(),
  state: Type.String(),
  nonce: Type.String(),
  verifier: Type.String(),
  clinic: Type.Optional(Type.String()),
});

type Pending = Static<typeof PendingSchema>;

function readPending(raw: string | undefined): Pending | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    return Value.Check(PendingSchema, parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function signInController(service: AuthService, options: SignInOptions): FastifyPluginAsyncTypebox {
  const pendingCookie = { ...refreshCookieOptions(options.cookie.secure), path: '/api/v1/auth/sign-in' };
  const loginPage = (clinic: string | undefined) => (clinic ? `/portal/${clinic}` : '/login');
  const back = (reply: FastifyReply, clinic: string | undefined, problem: string) =>
    reply.redirect(`${options.publicBaseUrl}${loginPage(clinic)}?signin=${problem}`);

  const newAccountPage = (clinic: string | undefined, email: string) =>
    `${options.publicBaseUrl}${clinic ? `/portal/${clinic}/register` : '/signup'}?email=${encodeURIComponent(email)}`;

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
      async () => options.providers.map(({ id, label }) => ({ id, label })),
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
        const provider = options.providers.find((candidate) => candidate.id === request.params.provider);
        if (!provider) return reply.callNotFound();
        const clinic = CLINIC_SLUG.test(request.query.clinic ?? '') ? request.query.clinic : undefined;
        const redirectUri = `${options.publicBaseUrl}/api/v1/auth/sign-in/${provider.id}/callback`;
        const started = await provider.start(redirectUri);
        const pending: Pending = {
          provider: provider.id,
          state: started.state,
          nonce: started.nonce,
          verifier: started.verifier,
          ...(clinic ? { clinic } : {}),
        };
        reply.setCookie(PENDING_COOKIE, Buffer.from(JSON.stringify(pending)).toString('base64url'), {
          ...pendingCookie,
          maxAge: PENDING_SECONDS,
        });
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
        const pending = readPending(request.cookies[PENDING_COOKIE]);
        reply.clearCookie(PENDING_COOKIE, pendingCookie);
        const provider = options.providers.find((candidate) => candidate.id === request.params.provider);
        if (!provider || !pending || pending.provider !== provider.id)
          return back(reply, pending?.clinic, 'failed');
        try {
          const identity = await provider.finish(new URL(request.url, options.publicBaseUrl), pending);
          if (!identity.email || !identity.emailVerified) return back(reply, pending.clinic, 'unverified');
          const session = await service.loginVerified(identity.email, pending.clinic);
          if (!session) return reply.redirect(newAccountPage(pending.clinic, identity.email));
          reply.setCookie(REFRESH_COOKIE, session.refreshToken, {
            ...refreshCookieOptions(options.cookie.secure),
            maxAge: options.cookie.maxAgeSeconds,
          });
          return reply.redirect(`${options.publicBaseUrl}/`);
        } catch (error) {
          request.log.warn({ err: error, provider: provider.id }, 'sign-in with a provider failed');
          return back(reply, pending.clinic, 'failed');
        }
      },
    );
  };
}

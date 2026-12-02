import fastifyCookie from '@fastify/cookie';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import type { AuthResult } from './auth.types.js';
import type { LoginService } from './login.service.js';
import { ProviderSignInService } from './provider-sign-in.service.js';
import { signInController } from './sign-in.controller.js';
import type { SignInProvider } from './sign-in-providers.js';

const BASE = 'http://app.test';

function fakeProvider(email: string, emailVerified = true): SignInProvider {
  return {
    id: 'google',
    label: 'Google',
    start: async (redirectUri) => ({
      url: `https://accounts.example/auth?redirect_uri=${encodeURIComponent(redirectUri)}&state=s1`,
      state: 's1',
      nonce: 'n1',
      verifier: 'v1',
    }),
    finish: async (callbackUrl, pending) => {
      if (callbackUrl.searchParams.get('state') !== pending.state) throw new Error('state mismatch');
      return { email, emailVerified };
    },
  };
}

async function appWith(provider: SignInProvider, known: string[]) {
  const asked: { email: string; clinic: string | undefined }[] = [];
  const service = {
    loginVerified: async (email: string, clinic: string | undefined) => {
      asked.push({ email, clinic });
      if (!known.includes(email)) return null;
      const session: AuthResult = { accessToken: 'a', refreshToken: 'r', user: {} as AuthResult['user'] };
      return session;
    },
  } as Pick<LoginService, 'loginVerified'> as LoginService;
  const app = Fastify().withTypeProvider<TypeBoxTypeProvider>();
  await app.register(fastifyCookie);
  await app.register(
    signInController(
      new ProviderSignInService({ login: service, providers: [provider], publicBaseUrl: BASE }),
      {
        secure: false,
        maxAgeSeconds: 60,
      },
    ),
    { prefix: '/api/v1' },
  );
  return { app, asked };
}

function cookieOf(header: string | string[] | undefined, name: string): string {
  const all = Array.isArray(header) ? header : [header ?? ''];
  const found = all.find((line) => line.startsWith(`${name}=`)) ?? '';
  return found.split(';')[0] ?? '';
}

describe('sign-in with a provider', () => {
  it('lists what is set up, sends the browser to the provider and logs an existing account in', async () => {
    const { app, asked } = await appWith(fakeProvider('mia@test.com'), ['mia@test.com']);
    const listed = await app.inject({ url: '/api/v1/auth/sign-in/providers' });
    expect(listed.json()).toEqual([{ id: 'google', label: 'Google' }]);

    const started = await app.inject({ url: '/api/v1/auth/sign-in/google?clinic=north-paws' });
    expect(started.statusCode).toBe(302);
    expect(started.headers.location).toContain(
      encodeURIComponent(`${BASE}/api/v1/auth/sign-in/google/callback`),
    );
    const pending = cookieOf(started.headers['set-cookie'], 'pp_signin');

    const back = await app.inject({
      url: '/api/v1/auth/sign-in/google/callback?code=c&state=s1',
      headers: { cookie: pending },
    });
    expect(back.headers.location).toBe(`${BASE}/`);
    expect(cookieOf(back.headers['set-cookie'], 'pp_refresh')).toBe('pp_refresh=r');
    expect(asked).toEqual([{ email: 'mia@test.com', clinic: 'north-paws' }]);
    await app.close();
  });

  it('returns to the login page with the reason when there is no account, no cookie or a wrong state', async () => {
    const { app } = await appWith(fakeProvider('stranger@test.com'), []);
    const started = await app.inject({ url: '/api/v1/auth/sign-in/google' });
    const pending = cookieOf(started.headers['set-cookie'], 'pp_signin');
    const unknown = await app.inject({
      url: '/api/v1/auth/sign-in/google/callback?code=c&state=s1',
      headers: { cookie: pending },
    });
    expect(unknown.headers.location).toBe(`${BASE}/signup?email=stranger%40test.com`);
    const noCookie = await app.inject({ url: '/api/v1/auth/sign-in/google/callback?code=c&state=s1' });
    expect(noCookie.headers.location).toBe(`${BASE}/login?signin=failed`);
    const forged = await app.inject({
      url: '/api/v1/auth/sign-in/google/callback?code=c&state=other',
      headers: { cookie: pending },
    });
    expect(forged.headers.location).toBe(`${BASE}/login?signin=failed`);
    expect((await app.inject({ url: '/api/v1/auth/sign-in/facebook' })).statusCode).toBe(404);
    await app.close();
  });

  it('refuses an email the provider has not confirmed', async () => {
    const { app } = await appWith(fakeProvider('mia@test.com', false), ['mia@test.com']);
    const started = await app.inject({ url: '/api/v1/auth/sign-in/google' });
    const back = await app.inject({
      url: '/api/v1/auth/sign-in/google/callback?code=c&state=s1',
      headers: { cookie: cookieOf(started.headers['set-cookie'], 'pp_signin') },
    });
    expect(back.headers.location).toBe(`${BASE}/login?signin=unverified`);
    await app.close();
  });
});

import { type Static, Type } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import type { AuthResult } from './auth.types.js';
import type { LoginService } from './login.service.js';
import type { SignInProvider } from './sign-in-providers.js';

const CLINIC_SLUG = /^[a-z0-9-]{1,64}$/;

const PendingSchema = Type.Object({
  provider: Type.String(),
  state: Type.String(),
  nonce: Type.String(),
  verifier: Type.String(),
  clinic: Type.Optional(Type.String()),
});

type Pending = Static<typeof PendingSchema>;

export type ProviderSignInDeps = {
  login: Pick<LoginService, 'loginVerified'>;
  providers: SignInProvider[];
  publicBaseUrl: string;
  log?: WarnLogger;
};

export type SignInStarted = { url: string; pending: string };

export type SignInFinished = { redirect: string; session?: AuthResult };

export type SignInReturn = { providerId: string; callbackUrl: string; pending: string | undefined };

export class ProviderSignInService {
  private readonly log: WarnLogger;

  constructor(private readonly deps: ProviderSignInDeps) {
    this.log = deps.log ?? silentLogger;
  }

  providers(): { id: string; label: string }[] {
    return this.deps.providers.map(({ id, label }) => ({ id, label }));
  }

  async start(providerId: string, clinic: string | undefined): Promise<SignInStarted | null> {
    const provider = this.provider(providerId);
    if (!provider) return null;
    const started = await provider.start(
      `${this.deps.publicBaseUrl}/api/v1/auth/sign-in/${provider.id}/callback`,
    );
    const pending: Pending = {
      provider: provider.id,
      state: started.state,
      nonce: started.nonce,
      verifier: started.verifier,
      ...(clinic !== undefined && CLINIC_SLUG.test(clinic) ? { clinic } : {}),
    };
    return { url: started.url, pending: Buffer.from(JSON.stringify(pending)).toString('base64url') };
  }

  async finish(back: SignInReturn): Promise<SignInFinished> {
    const pending = readPending(back.pending);
    const provider = this.provider(back.providerId);
    if (!provider || !pending || pending.provider !== provider.id)
      return this.problem(pending?.clinic, 'failed');
    try {
      const identity = await provider.finish(new URL(back.callbackUrl, this.deps.publicBaseUrl), pending);
      if (!identity.email || !identity.emailVerified) return this.problem(pending.clinic, 'unverified');
      const session = await this.deps.login.loginVerified(identity.email, pending.clinic);
      return session
        ? { redirect: `${this.deps.publicBaseUrl}/`, session }
        : { redirect: this.newAccountPage(pending.clinic, identity.email) };
    } catch (err) {
      this.log.warn({ err, provider: provider.id }, 'sign-in with a provider failed');
      return this.problem(pending.clinic, 'failed');
    }
  }

  private provider(id: string): SignInProvider | undefined {
    return this.deps.providers.find((candidate) => candidate.id === id);
  }

  private problem(clinic: string | undefined, problem: string): SignInFinished {
    const loginPage = clinic ? `/portal/${clinic}` : '/login';
    return { redirect: `${this.deps.publicBaseUrl}${loginPage}?signin=${problem}` };
  }

  private newAccountPage(clinic: string | undefined, email: string): string {
    const page = clinic ? `/portal/${clinic}/register` : '/signup';
    return `${this.deps.publicBaseUrl}${page}?email=${encodeURIComponent(email)}`;
  }
}

function readPending(raw: string | undefined): Pending | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    return Value.Check(PendingSchema, parsed) ? parsed : null;
  } catch {
    return null;
  }
}

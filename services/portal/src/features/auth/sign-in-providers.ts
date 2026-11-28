import * as oidc from 'openid-client';
import type { SignInProviderConfig } from '../../common/config.js';

export type SignInStart = { url: string; state: string; nonce: string; verifier: string };

export type SignInPending = { state: string; nonce: string; verifier: string };

export type SignedInIdentity = { email: string; emailVerified: boolean };

export interface SignInProvider {
  readonly id: string;
  readonly label: string;
  start(redirectUri: string): Promise<SignInStart>;
  finish(callbackUrl: URL, pending: SignInPending): Promise<SignedInIdentity>;
}

export class OidcSignInProvider implements SignInProvider {
  readonly id: string;
  readonly label: string;
  private configuration: Promise<oidc.Configuration> | null = null;

  constructor(private readonly config: SignInProviderConfig) {
    this.id = config.id;
    this.label = config.label;
  }

  private discovered(): Promise<oidc.Configuration> {
    this.configuration ??= oidc
      .discovery(new URL(this.config.issuer), this.config.clientId, this.config.clientSecret)
      .catch((error: unknown) => {
        this.configuration = null;
        throw error;
      });
    return this.configuration;
  }

  async start(redirectUri: string): Promise<SignInStart> {
    const verifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const url = oidc.buildAuthorizationUrl(await this.discovered(), {
      redirect_uri: redirectUri,
      scope: 'openid email profile',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
      state,
      nonce,
    });
    return { url: url.href, state, nonce, verifier };
  }

  async finish(callbackUrl: URL, pending: SignInPending): Promise<SignedInIdentity> {
    const tokens = await oidc.authorizationCodeGrant(await this.discovered(), callbackUrl, {
      pkceCodeVerifier: pending.verifier,
      expectedState: pending.state,
      expectedNonce: pending.nonce,
    });
    const claims = tokens.claims();
    const email = typeof claims?.['email'] === 'string' ? claims['email'] : '';
    return { email, emailVerified: claims?.['email_verified'] !== false };
  }
}

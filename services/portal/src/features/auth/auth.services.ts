import type { TokenService } from '../../common/auth/auth.js';
import type { Mailer } from '../../common/mailer.js';
import type { WarnLogger } from '../../common/observability/logger.js';
import type { Clock } from '../../common/time.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import { AccountMail } from './account-mail.js';
import type { DemoSessions } from './auth.types.js';
import { LoginService } from './login.service.js';
import { ProfileService } from './profile.service.js';
import type { RateLimitsRepo } from './rate-limits.repository.js';
import { RegistrationService } from './registration.service.js';
import { SessionsService } from './sessions.service.js';
import type { UsersRepo } from './users.repository.js';

export type AuthDeps = {
  users: UsersRepo;
  owners: OwnersRepo;
  clinics: ClinicsRepo;
  tokens: TokenService;
  clock: Clock;
  rateLimits: RateLimitsRepo;
  demoSessions?: DemoSessions;
  mailer?: Mailer;
  publicBaseUrl?: string;
  log?: WarnLogger;
  mail?: AccountMail;
};

export type AuthServices = {
  sessions: SessionsService;
  login: LoginService;
  registration: RegistrationService;
  profile: ProfileService;
};

export function createAuthServices(deps: AuthDeps): AuthServices {
  const mail =
    deps.mail ?? new AccountMail({ mailer: deps.mailer, publicBaseUrl: deps.publicBaseUrl, log: deps.log });
  const sessions = new SessionsService({ ...deps, demoSessions: deps.demoSessions });
  const login = new LoginService({ ...deps, sessions, mail });
  const registration = new RegistrationService({ ...deps, sessions, login, mail });
  const profile = new ProfileService({ ...deps, sessions });
  return { sessions, login, registration, profile };
}

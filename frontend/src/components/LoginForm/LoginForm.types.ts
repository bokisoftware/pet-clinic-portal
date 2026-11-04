import type { LogInBody } from '../../api/generated/portal';

export type LoginCredentials = Pick<LogInBody, 'email' | 'password'>;

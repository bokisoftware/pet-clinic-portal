import type { LogInBody } from '../../../api/generated';

export type LoginCredentials = Pick<LogInBody, 'email' | 'password'>;

export type Props = {
  onSubmit: (values: LoginCredentials) => Promise<void>;
  disabled?: boolean;
  forgotHref?: string;
  clinicSlug?: string;
};

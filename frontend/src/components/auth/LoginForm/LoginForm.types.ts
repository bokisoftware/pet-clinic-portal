import type { DemoAccountPortal, LogInBody } from '../../../api/generated';

export type LoginCredentials = Pick<LogInBody, 'email' | 'password'>;

export type Props = {
  onSubmit: (values: LoginCredentials) => Promise<void>;
  disabled?: boolean;
  demoPortal?: DemoAccountPortal | undefined;
  clinicSlug?: string | undefined;
};

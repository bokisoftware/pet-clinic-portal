import type { LoginCredentials } from '../LoginForm.types';

export type Props = {
  email: string;
  onSubmit: (values: LoginCredentials) => Promise<void>;
  disabled?: boolean;
  forgotHref?: string | undefined;
};

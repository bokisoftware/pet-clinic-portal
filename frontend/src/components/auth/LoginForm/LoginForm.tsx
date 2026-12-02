import './LoginForm.css';
import { useState } from 'react';
import Link from '@mui/material/Link';
import { LinkLogin } from './LinkLogin';
import { PasswordLogin } from './PasswordLogin';
import { ProviderSignIn } from './ProviderSignIn';
import type { LogInBody } from '../../../api/generated';

export type LoginCredentials = Pick<LogInBody, 'email' | 'password'>;

export type Props = {
  onSubmit: (values: LoginCredentials) => Promise<void>;
  disabled?: boolean;
  forgotHref?: string;
  clinicSlug?: string;
};

export function LoginForm({ onSubmit, disabled = false, forgotHref, clinicSlug }: Props) {
  const [withPassword, setWithPassword] = useState(false);
  const [email, setEmail] = useState('');
  return (
    <div className="login-form">
      {withPassword ? (
        <PasswordLogin email={email} onSubmit={onSubmit} disabled={disabled} forgotHref={forgotHref} />
      ) : (
        <LinkLogin email={email} onEmail={setEmail} clinicSlug={clinicSlug} disabled={disabled} />
      )}
      <Link
        component="button"
        type="button"
        variant="body2"
        className="switch"
        onClick={() => setWithPassword(!withPassword)}
        data-testid={withPassword ? 'login-with-email' : 'login-with-password'}
      >
        {withPassword ? 'Log in with an email link' : 'Log in with password'}
      </Link>
      <ProviderSignIn clinicSlug={clinicSlug} disabled={disabled} />
    </div>
  );
}

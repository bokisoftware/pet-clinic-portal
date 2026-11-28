import Link from '@mui/material/Link';
import { Link as RouterLink } from 'react-router';
import './LoginForm.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import { isProblem } from '../../../api/problems';
import { LinkLogin } from './LinkLogin';
import { ProviderSignIn } from './ProviderSignIn';
import type { LoginCredentials, Props } from './LoginForm.types';
import { bodyResolver } from '../../../lib/bodyResolver';
import { zLogInBody } from '../../../api/generated/zod.gen';

export function LoginForm({ onSubmit, disabled = false, forgotHref, clinicSlug }: Props) {
  const form = useForm<LoginCredentials>({
    defaultValues: { email: '', password: '' },
    resolver: bodyResolver(zLogInBody),
  });
  const rootError = form.formState.errors.root?.message;
  const email = useWatch({ control: form.control, name: 'email' });

  async function submit(values: LoginCredentials) {
    try {
      await onSubmit(values);
    } catch (err) {
      const message =
        isProblem(err) && err.status === 401 ? 'Invalid credentials' : 'Logging in failed. Try again.';
      form.setError('root', { message });
    }
  }

  return (
    <form className="login-form" onSubmit={form.handleSubmit(submit)} noValidate>
      <Controller
        name="email"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Email"
            type="email"
            autoComplete="email"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'email-input' } }}
          />
        )}
      />
      <Controller
        name="password"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Password"
            type="password"
            autoComplete="current-password"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'password-input' } }}
          />
        )}
      />
      {rootError && (
        <Alert className="error" severity="error" data-testid="login-error">
          {rootError}
        </Alert>
      )}
      <Button
        className="submit"
        type="submit"
        fullWidth
        variant="contained"
        disabled={disabled || form.formState.isSubmitting}
        data-testid="login-button"
      >
        Log in
      </Button>
      <LinkLogin email={email} clinicSlug={clinicSlug} disabled={disabled} />
      <ProviderSignIn clinicSlug={clinicSlug} disabled={disabled} />
      {forgotHref && (
        <Link component={RouterLink} to={forgotHref} variant="body2" data-testid="forgot-password-link">
          Forgot password?
        </Link>
      )}
    </form>
  );
}

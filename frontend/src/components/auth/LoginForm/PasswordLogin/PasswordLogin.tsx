import './PasswordLogin.css';
import Link from '@mui/material/Link';
import { Link as RouterLink } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import { isProblem } from '../../../../api/problems';
import type { LoginCredentials } from '../LoginForm';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { zLogInBody } from '../../../../api/generated/zod.gen';

export type Props = {
  email: string;
  onSubmit: (values: LoginCredentials) => Promise<void>;
  disabled?: boolean;
  forgotHref?: string | undefined;
};

export function PasswordLogin({ email, onSubmit, disabled = false, forgotHref }: Props) {
  const form = useForm<LoginCredentials>({
    defaultValues: { email, password: '' },
    resolver: bodyResolver(zLogInBody),
  });
  const rootError = form.formState.errors.root?.message;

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
    <form className="password-login" onSubmit={form.handleSubmit(submit)} noValidate>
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
      {forgotHref && (
        <Link component={RouterLink} to={forgotHref} variant="body2" data-testid="forgot-password-link">
          Forgot password?
        </Link>
      )}
    </form>
  );
}

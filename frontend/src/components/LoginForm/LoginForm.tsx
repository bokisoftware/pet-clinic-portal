import './LoginForm.css';
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useState } from 'react';
import { ApiError } from '../../api/client';
import type { LoginCredentials } from './LoginForm.types';
import { useQuery } from '@tanstack/react-query';
import { listDemoAccountsOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { type DemoAccountPortal } from '../../api/generated/portal';
import { bodyResolver } from '../../lib/bodyResolver';
import { zLogInBody } from '../../api/generated/portal/zod.gen';

type Props = {
  onSubmit: (values: LoginCredentials) => Promise<void>;
  disabled?: boolean;
  demoPortal?: DemoAccountPortal | undefined;
  clinicSlug?: string | undefined;
};

export function LoginForm({ onSubmit, disabled = false, demoPortal, clinicSlug }: Props) {
  const demo = useQuery({
    ...listDemoAccountsOptions(),
    enabled: demoPortal !== undefined,
    staleTime: Infinity,
  });
  const demoAccounts = (demo.data?.accounts ?? []).filter(
    (account) =>
      account.portal === demoPortal && (demoPortal !== 'owner' || account.clinicSlug === clinicSlug),
  );
  const [demoMenu, setDemoMenu] = useState<HTMLElement | null>(null);
  const form = useForm<LoginCredentials>({
    defaultValues: { email: '', password: '' },
    resolver: bodyResolver(zLogInBody),
  });
  const rootError = form.formState.errors.root?.message;

  async function submit(values: LoginCredentials) {
    try {
      await onSubmit(values);
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 401
          ? 'Invalid credentials'
          : 'Logging in failed. Try again.';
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
      {demoAccounts.length > 0 && (
        <>
          <Button
            variant="outlined"
            fullWidth
            disabled={disabled || form.formState.isSubmitting}
            onClick={(event) => setDemoMenu(event.currentTarget)}
            data-testid="demo-account-button"
          >
            Try a demo account
          </Button>
          <Menu anchorEl={demoMenu} open={demoMenu !== null} onClose={() => setDemoMenu(null)}>
            {demoAccounts.map((account) => (
              <MenuItem
                key={account.email}
                data-testid="demo-account-option"
                onClick={() => {
                  setDemoMenu(null);
                  form.setValue('email', account.email);
                  form.setValue('password', account.password);
                  void form.handleSubmit(submit)();
                }}
              >
                <ListItemText primary={account.label} secondary={account.detail} />
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
    </form>
  );
}

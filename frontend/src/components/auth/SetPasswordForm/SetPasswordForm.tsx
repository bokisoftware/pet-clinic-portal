import './SetPasswordForm.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { zActivateAccountBody } from '../../../api/generated/zod.gen';
import { errorMessage } from '../../../api/problems';
import { homeFor } from '../../../auth/store';
import { useAuth } from '../../../auth/useAuth';
import { bodyResolver } from '../../../lib/bodyResolver';
import { strongPassword } from '../../../lib/passwordStrength';
import { PasswordField } from '../../ui/PasswordField';
import type { ReactNode } from 'react';

export type Values = { password: string };

export type Props = {
  token: string;
  submitLabel: string;
  failed: string;
  errorTestId: string;
  submitTestId: string;
  afterError?: ReactNode;
};

export function SetPasswordForm({
  token,
  submitLabel,
  failed,
  errorTestId,
  submitTestId,
  afterError,
}: Props) {
  const { activate } = useAuth();
  const navigate = useNavigate();
  const form = useForm<Values>({
    defaultValues: { password: '' },
    resolver: strongPassword(
      bodyResolver(zActivateAccountBody, (values) => ({ token, password: values.password })),
      'password',
    ),
  });
  const rootError = form.formState.errors.root?.message;

  async function submit(values: Values) {
    try {
      const me = await activate({ token, password: values.password });
      void navigate(homeFor(me), { replace: true });
    } catch (err) {
      form.setError('root', { message: errorMessage(err, failed) });
    }
  }

  return (
    <form className="set-password-form" onSubmit={form.handleSubmit(submit)} noValidate>
      <PasswordField
        control={form.control}
        name="password"
        label="Password"
        testId="password-input"
        autoComplete="new-password"
      />
      {rootError && (
        <Alert severity="error" data-testid={errorTestId}>
          {rootError} {afterError}
        </Alert>
      )}
      <Button
        type="submit"
        variant="contained"
        disabled={form.formState.isSubmitting}
        data-testid={submitTestId}
      >
        {submitLabel}
      </Button>
    </form>
  );
}

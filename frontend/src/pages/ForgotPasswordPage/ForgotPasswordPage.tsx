import './ForgotPasswordPage.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { forgotPasswordMutation } from '../../api/generated/@tanstack/react-query.gen';
import { zForgotPasswordBody } from '../../api/generated/zod.gen';
import { ownerPath, PUBLIC } from '../../app/paths';
import { PublicPage } from '../../components/layout/PublicPage';
import { bodyResolver } from '../../lib/bodyResolver';
import type { Values } from './ForgotPasswordPage.types';

export function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const clinicSlug = params.get('clinic') ?? undefined;
  const send = useMutation(forgotPasswordMutation());
  const form = useForm<Values>({
    defaultValues: { email: '' },
    resolver: bodyResolver(zForgotPasswordBody, (values) => ({ email: values.email.trim() })),
  });
  const back = clinicSlug ? ownerPath.login(clinicSlug) : PUBLIC.clinicLogin;

  return (
    <PublicPage className="forgot-password-page" testId="forgot-password-page">
      <Typography className="title" variant="h4" component="h1">
        Forgot password
      </Typography>
      {send.isSuccess ? (
        <Alert severity="success" data-testid="forgot-sent">
          If that address has an account, a link to set a new password is on its way. It works for an hour.
        </Alert>
      ) : (
        <form
          className="form"
          noValidate
          onSubmit={form.handleSubmit((values) =>
            send.mutate({
              body: clinicSlug ? { email: values.email.trim(), clinicSlug } : { email: values.email.trim() },
            }),
          )}
        >
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                type="email"
                label="Email"
                autoComplete="email"
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': 'forgot-email-input' } }}
              />
            )}
          />
          {send.isError && <Alert severity="error">That did not work. Try again.</Alert>}
          <div className="actions">
            <Button type="submit" variant="contained" disabled={send.isPending} data-testid="forgot-submit">
              Send link
            </Button>
            <Link component={RouterLink} to={back}>
              Back to log in
            </Link>
          </div>
        </form>
      )}
    </PublicPage>
  );
}

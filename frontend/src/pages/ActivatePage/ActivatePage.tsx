import './ActivatePage.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { errorMessage } from '../../api/apiError';
import { useQuery } from '@tanstack/react-query';
import { getClinicOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { ErrorState } from '../../components/ErrorState';
import { LoadingState } from '../../components/LoadingState';
import { PublicPage } from '../../components/PublicPage';
import { bodyResolver } from '../../lib/bodyResolver';
import { zActivateAccountBody } from '../../api/generated/portal/zod.gen';
import type { Values } from './ActivatePage.types';

export function ActivatePage() {
  const { clinicSlug = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const { activate } = useAuth();
  const navigate = useNavigate();
  const form = useForm<Values>({
    defaultValues: { password: '' },
    resolver: bodyResolver(zActivateAccountBody, (values) => ({ token, password: values.password })),
  });
  const rootError = form.formState.errors.root?.message;

  async function submit(values: Values) {
    try {
      const me = await activate({ token, password: values.password });
      void navigate(homeFor(me), { replace: true });
    } catch (err) {
      form.setError('root', {
        message: errorMessage(err, 'Activation failed. Try again.'),
      });
    }
  }

  return (
    <PublicPage
      className="activate-page"
      testId="activate-page"
      brand={clinic.isSuccess ? clinic.data.name : null}
    >
      {clinic.isPending && <LoadingState label="Loading clinic" />}
      {clinic.isError && (
        <ErrorState message="This clinic could not be loaded." onRetry={() => void clinic.refetch()} />
      )}
      {clinic.isSuccess && (
        <>
          <Typography className="title" variant="h4" component="h1">
            Set your password
          </Typography>
          {token ? (
            <form className="form" onSubmit={form.handleSubmit(submit)} noValidate>
              <Controller
                name="password"
                control={form.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Password (8+ characters)"
                    type="password"
                    autoComplete="new-password"
                    fullWidth
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                    slotProps={{ htmlInput: { 'data-testid': 'password-input' } }}
                  />
                )}
              />
              {rootError && (
                <Alert severity="error" data-testid="activate-error">
                  {rootError}
                </Alert>
              )}
              <Button
                type="submit"
                variant="contained"
                disabled={form.formState.isSubmitting}
                data-testid="activate-button"
              >
                Activate
              </Button>
            </form>
          ) : (
            <Alert severity="error" data-testid="activate-error">
              This invite link is incomplete. Ask the clinic for a new one.
            </Alert>
          )}
        </>
      )}
    </PublicPage>
  );
}

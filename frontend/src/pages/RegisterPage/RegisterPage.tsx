import './RegisterPage.css';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Link from '@mui/material/Link';
import { Controller, useForm } from 'react-hook-form';
import { Link as RouterLink, useNavigate, useParams } from 'react-router';
import { errorMessage, fieldErrorsOf } from '../../api/client';
import { useQuery } from '@tanstack/react-query';
import { getClinicOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { ErrorState } from '../../components/ErrorState';
import { LoadingState } from '../../components/LoadingState';
import { DemoCallout } from '../../components/DemoCallout';
import { PublicPage } from '../../components/PublicPage';
import { bodyResolver } from '../../lib/bodyResolver';
import { zRegisterOwnerBody } from '../../api/generated/portal/zod.gen';

type Values = { email: string; password: string; displayName: string; phone: string };

const FIELDS: { name: keyof Values; label: string; type: string; autoComplete: string; testId: string }[] = [
  {
    name: 'displayName',
    label: 'Name',
    type: 'text',
    autoComplete: 'name',
    testId: 'display-name-input',
  },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', testId: 'email-input' },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel', testId: 'phone-input' },
  {
    name: 'password',
    label: 'Password (8+ characters)',
    type: 'password',
    autoComplete: 'new-password',
    testId: 'password-input',
  },
];

export function RegisterPage() {
  const { clinicSlug = '' } = useParams();
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const { register } = useAuth();
  const navigate = useNavigate();
  const form = useForm<Values>({
    defaultValues: { email: '', password: '', displayName: '', phone: '' },
    resolver: bodyResolver(zRegisterOwnerBody, (values) => ({ clinicSlug, ...values })),
  });
  const rootError = form.formState.errors.root?.message;

  async function submit(values: Values) {
    try {
      const me = await register({ clinicSlug, ...values });
      void navigate(homeFor(me), { replace: true });
    } catch (err) {
      const details = fieldErrorsOf(err);
      for (const d of details) {
        if (d.path in values) form.setError(d.path as keyof Values, { message: d.message });
      }
      if (details.length === 0) {
        form.setError('root', {
          message: errorMessage(err, 'Registration failed. Try again.'),
        });
      }
    }
  }

  return (
    <PublicPage
      className="register-page"
      testId="register-page"
      brand={clinic.isSuccess ? clinic.data.name : null}
    >
      {clinic.isPending && <LoadingState label="Loading clinic" />}
      {clinic.isError && (
        <ErrorState message="This clinic could not be loaded." onRetry={() => void clinic.refetch()} />
      )}
      {clinic.isSuccess && (
        <>
          <Typography className="title" variant="h4" component="h1">
            Register
          </Typography>
          <DemoCallout />
          <form className="form" onSubmit={form.handleSubmit(submit)} noValidate>
            {FIELDS.map((f) => (
              <Controller
                key={f.name}
                name={f.name}
                control={form.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label={f.label}
                    type={f.type}
                    autoComplete={f.autoComplete}
                    fullWidth
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                    slotProps={{ htmlInput: { 'data-testid': f.testId } }}
                  />
                )}
              />
            ))}
            {rootError && (
              <Alert severity="error" data-testid="register-error">
                {rootError}
              </Alert>
            )}
            <Button
              type="submit"
              variant="contained"
              disabled={form.formState.isSubmitting}
              data-testid="register-button"
            >
              Register
            </Button>
          </form>
          <Typography className="hint" variant="body2">
            <Link component={RouterLink} to={`/portal/${clinicSlug}`} data-testid="login-link">
              Log in
            </Link>
          </Typography>
        </>
      )}
    </PublicPage>
  );
}

import { PasswordField } from '../../components/ui/PasswordField';
import { strongPassword } from '../../lib/passwordStrength';
import './RegisterPage.css';
import { QueryView } from '../../components/ui/QueryView';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Link from '@mui/material/Link';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router';
import { useState } from 'react';
import { LinkSent } from '../../components/auth/LinkSent';
import { ProviderSignIn } from '../../components/auth/LoginForm/ProviderSignIn';
import { isFormPath } from '../../lib/formPaths';
import { errorMessage, fieldErrorsOf } from '../../api/problems';
import { useQuery } from '@tanstack/react-query';
import { getClinicOptions } from '../../api/generated/@tanstack/react-query.gen';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { DemoCallout } from '../components/DemoCallout';
import { PublicPage } from '../../components/layout/PublicPage';
import { bodyResolver } from '../../lib/bodyResolver';
import { zRegisterOwnerBody } from '../../api/generated/zod.gen';
import { ownerPath } from '../../app/paths';
import type { RegisterOwnerBody } from '../../api/generated';

const FIELDS: Field[] = [
  {
    name: 'displayName',
    label: 'Name',
    type: 'text',
    autoComplete: 'name',
    testId: 'display-name-input',
  },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', testId: 'email-input' },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel', testId: 'phone-input' },
];

function registration(clinicSlug: string, values: Values, withPassword: boolean): RegisterOwnerBody {
  const { password, ...rest } = values;
  return { clinicSlug, ...rest, ...(withPassword ? { password } : {}) };
}

export type Values = { email: string; password: string; displayName: string; phone: string };

type Field = { name: keyof Values; label: string; type: string; autoComplete: string; testId: string };

export function RegisterPage() {
  const { clinicSlug = '' } = useParams();
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [withPassword, setWithPassword] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<Values>({
    defaultValues: { email: params.get('email') ?? '', password: '', displayName: '', phone: '' },
    resolver: strongPassword(
      bodyResolver(zRegisterOwnerBody, (values) => registration(clinicSlug, values, withPassword)),
      'password',
      (values) => [values.email, values.displayName],
    ),
  });
  const rootError = form.formState.errors.root?.message;
  const related = useWatch({ control: form.control, name: ['email', 'displayName'] });

  async function submit(values: Values) {
    try {
      const me = await register(registration(clinicSlug, values, withPassword));
      if (me) void navigate(homeFor(me), { replace: true });
      else setSentTo(values.email.trim());
    } catch (err) {
      const details = fieldErrorsOf(err);
      for (const detail of details) {
        if (isFormPath(values, detail.path)) form.setError(detail.path, { message: detail.message });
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
      <QueryView query={clinic} loading="Loading clinic" error="This clinic could not be loaded.">
        {() =>
          sentTo !== null ? (
            <LinkSent email={sentTo} loginHref={ownerPath.login(clinicSlug)} />
          ) : (
            <>
              <Typography className="title" variant="h4" component="h1">
                Register
              </Typography>
              <DemoCallout />
              <form className="form" onSubmit={form.handleSubmit(submit)} noValidate>
                {FIELDS.map((spec) => (
                  <Controller
                    key={spec.name}
                    name={spec.name}
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        label={spec.label}
                        type={spec.type}
                        autoComplete={spec.autoComplete}
                        fullWidth
                        error={fieldState.invalid}
                        helperText={fieldState.error?.message}
                        slotProps={{ htmlInput: { 'data-testid': spec.testId } }}
                      />
                    )}
                  />
                ))}
                {withPassword && (
                  <PasswordField
                    control={form.control}
                    name="password"
                    label="Password"
                    testId="password-input"
                    autoComplete="new-password"
                    related={related}
                  />
                )}
                <Link
                  component="button"
                  type="button"
                  variant="body2"
                  className="switch"
                  onClick={() => setWithPassword(!withPassword)}
                  data-testid="register-use-password"
                >
                  {withPassword ? 'Register without a password' : 'Set a password'}
                </Link>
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
              <ProviderSignIn clinicSlug={clinicSlug} />
              <Typography className="hint" variant="body2">
                <Link component={RouterLink} to={ownerPath.login(clinicSlug)} data-testid="login-link">
                  Log in
                </Link>
              </Typography>
            </>
          )
        }
      </QueryView>
    </PublicPage>
  );
}

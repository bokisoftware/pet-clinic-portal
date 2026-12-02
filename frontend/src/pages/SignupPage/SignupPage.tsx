import { PasswordField } from '../../components/ui/PasswordField';
import { strongPassword } from '../../lib/passwordStrength';
import './SignupPage.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import { useState } from 'react';
import { LinkSent } from '../../components/auth/LinkSent';
import { ProviderSignIn } from '../../components/auth/LoginForm/ProviderSignIn';
import { FormTextField } from '../../components/ui/FormTextField';
import type { SignUpClinicBody } from '../../api/generated';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { applyServerErrors } from '../../lib/saveBarForm';
import { DemoCallout } from '../components/DemoCallout';
import { PublicPage } from '../../components/layout/PublicPage';
import { bodyResolver } from '../../lib/bodyResolver';
import { zSignUpClinicBody } from '../../api/generated/zod.gen';
import { PUBLIC } from '../../app/paths';

const TIME_ZONES = Intl.supportedValuesOf('timeZone');

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function prepared(values: SignUpClinicBody, withPassword: boolean): SignUpClinicBody {
  const { password, ...rest } = values;
  return {
    ...rest,
    ...(withPassword ? { password: password ?? '' } : {}),
    clinicName: values.clinicName.trim(),
    address: values.address.trim(),
    displayName: values.displayName.trim(),
    email: values.email.trim(),
  };
}

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const [withPassword, setWithPassword] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<SignUpClinicBody>({
    defaultValues: {
      clinicName: '',
      address: '',
      timezone: browserTimeZone(),
      displayName: '',
      email: query.get('email') ?? '',
      password: '',
    },
    resolver: strongPassword(
      bodyResolver(zSignUpClinicBody, (values) => prepared(values, withPassword)),
      'password',
      (values) => [values.clinicName, values.email, values.displayName],
    ),
  });
  const related = useWatch({ control: form.control, name: ['clinicName', 'email', 'displayName'] });

  async function submit(values: SignUpClinicBody) {
    try {
      const body = prepared(values, withPassword);
      const me = await signup(body);
      if (me) void navigate(homeFor(me), { replace: true });
      else setSentTo(body.email);
    } catch (error) {
      applyServerErrors(form, error);
    }
  }

  if (sentTo !== null)
    return (
      <PublicPage className="signup-page" testId="signup-page" width="sm">
        <Typography variant="h4" component="h1">
          Create your clinic
        </Typography>
        <LinkSent email={sentTo} loginHref={PUBLIC.clinicLogin} />
      </PublicPage>
    );

  return (
    <PublicPage className="signup-page" testId="signup-page" width="sm">
      <Typography variant="h4" component="h1">
        Create your clinic
      </Typography>
      <DemoCallout />
      <Stack component="form" className="form" onSubmit={form.handleSubmit(submit)} noValidate>
        <Typography variant="subtitle2" component="h2" className="group">
          Clinic
        </Typography>
        <FormTextField
          control={form.control}
          name="clinicName"
          label="Clinic name"
          testId="signup-clinicName-input"
        />
        <FormTextField
          control={form.control}
          name="address"
          label="Address"
          testId="signup-address-input"
          autoComplete="street-address"
        />
        <Controller
          name="timezone"
          control={form.control}
          render={({ field }) => (
            <Autocomplete
              options={TIME_ZONES}
              value={field.value}
              disableClearable
              onChange={(_, value) => field.onChange(value)}
              renderInput={(params) => <TextField {...params} label="Time zone" />}
            />
          )}
        />
        <Typography variant="subtitle2" component="h2" className="group">
          You
        </Typography>
        <FormTextField
          control={form.control}
          name="displayName"
          label="Your name"
          testId="signup-displayName-input"
          autoComplete="name"
        />
        <FormTextField
          control={form.control}
          name="email"
          label="Email"
          testId="signup-email-input"
          type="email"
          autoComplete="email"
        />
        {withPassword && (
          <PasswordField
            control={form.control}
            name="password"
            label="Password"
            testId="signup-password-input"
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
          data-testid="signup-use-password"
        >
          {withPassword ? 'Sign up without a password' : 'Set a password'}
        </Link>
        {form.formState.errors.root && (
          <Alert severity="error" data-testid="signup-error">
            {form.formState.errors.root.message}
          </Alert>
        )}
        <Button
          type="submit"
          variant="contained"
          fullWidth
          disabled={form.formState.isSubmitting}
          data-testid="signup-button"
        >
          Create clinic
        </Button>
      </Stack>
      <ProviderSignIn />
      <Typography variant="body2" className="hint">
        <Link component={RouterLink} to={PUBLIC.clinicLogin}>
          Log in instead
        </Link>
      </Typography>
    </PublicPage>
  );
}

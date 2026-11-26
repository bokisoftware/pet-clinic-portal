import { PasswordField } from '../../components/ui/PasswordField';
import { strongPassword } from '../../lib/strongPassword';
import './SignupPage.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useNavigate } from 'react-router';
import { FormTextField } from '../../components/ui/FormTextField';
import type { SignUpClinicBody } from '../../api/generated';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { applyServerErrors } from '../../lib/saveBarForm';
import { DemoCallout } from '../components/DemoCallout';
import { PublicPage } from '../../components/layout/PublicPage';
import { bodyResolver } from '../../lib/bodyResolver';
import { zSignUpClinicBody } from '../../api/generated/zod.gen';
import { TIME_ZONES } from './SignupPage.constants';
import { browserTimeZone, trimmed } from './SignupPage.helpers';
import { PUBLIC } from '../../app/paths';

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const form = useForm<SignUpClinicBody>({
    defaultValues: {
      clinicName: '',
      address: '',
      timezone: browserTimeZone(),
      displayName: '',
      email: '',
      password: '',
    },
    resolver: strongPassword(bodyResolver(zSignUpClinicBody, trimmed), 'password', (values) => [
      values.clinicName,
      values.email,
      values.displayName,
    ]),
  });
  const related = useWatch({ control: form.control, name: ['clinicName', 'email', 'displayName'] });

  async function submit(values: SignUpClinicBody) {
    try {
      const me = await signup(trimmed(values));
      void navigate(homeFor(me), { replace: true });
    } catch (error) {
      applyServerErrors(form, error);
    }
  }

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
        <PasswordField
          control={form.control}
          name="password"
          label="Password"
          testId="signup-password-input"
          autoComplete="new-password"
          related={related}
        />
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
      <Typography variant="body2" className="hint">
        <Link component={RouterLink} to={PUBLIC.clinicLogin}>
          Log in instead
        </Link>
      </Typography>
    </PublicPage>
  );
}

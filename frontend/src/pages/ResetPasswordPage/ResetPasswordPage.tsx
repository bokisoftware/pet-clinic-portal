import './ResetPasswordPage.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import { zActivateAccountBody } from '../../api/generated/zod.gen';
import { errorMessage } from '../../api/problems';
import { PUBLIC } from '../../app/paths';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { PublicPage } from '../../components/layout/PublicPage';
import { PasswordField } from '../../components/ui/PasswordField';
import { bodyResolver } from '../../lib/bodyResolver';
import { strongPassword } from '../../lib/strongPassword';
import type { Values } from './ResetPasswordPage.types';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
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
      form.setError('root', { message: errorMessage(err, 'This link no longer works. Ask for a new one.') });
    }
  }

  return (
    <PublicPage className="reset-password-page" testId="reset-password-page">
      <Typography className="title" variant="h4" component="h1">
        New password
      </Typography>
      {token ? (
        <form className="form" onSubmit={form.handleSubmit(submit)} noValidate>
          <PasswordField
            control={form.control}
            name="password"
            label="Password"
            testId="password-input"
            autoComplete="new-password"
          />
          {rootError && (
            <Alert severity="error" data-testid="reset-error">
              {rootError}{' '}
              <Link component={RouterLink} to={PUBLIC.forgot}>
                Send a new link
              </Link>
            </Alert>
          )}
          <Button
            type="submit"
            variant="contained"
            disabled={form.formState.isSubmitting}
            data-testid="reset-button"
          >
            Save password
          </Button>
        </form>
      ) : (
        <Alert severity="error" data-testid="reset-error">
          This link is incomplete.{' '}
          <Link component={RouterLink} to={PUBLIC.forgot}>
            Send a new link
          </Link>
        </Alert>
      )}
    </PublicPage>
  );
}

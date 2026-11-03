import './MailLoginPage.css';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router';
import type { LoginCredentials } from '../../api/hooks/useAuthApi';
import { useAuth } from '../../auth/useAuth';
import { LoadingState } from '../../components/LoadingState';
import { LoginForm } from '../../components/LoginForm';
import { PublicPage } from '../../components/PublicPage';
import { ownerDemoAccounts, STAFF_DEMO_ACCOUNTS } from '../../lib/demoAccounts';

export function MailLoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const clinic = params.get('clinic');

  if (status === 'authenticated') return <Navigate to="/mail" replace />;

  async function onSubmit(values: LoginCredentials) {
    await login(clinic ? { ...values, clinicSlug: clinic } : values);
    void navigate('/mail', { replace: true });
  }

  return (
    <PublicPage className="mail-login-page" testId="mail-login-page">
      <Typography className="title" variant="h4" component="h1">
        Mail
      </Typography>
      {status === 'loading' ? (
        <LoadingState label="Checking your session" />
      ) : (
        <LoginForm
          onSubmit={onSubmit}
          demoAccounts={clinic ? ownerDemoAccounts(clinic) : STAFF_DEMO_ACCOUNTS}
        />
      )}
      <Typography variant="body2" className="hint">
        {clinic ? (
          <Link component={RouterLink} to="/mail/login" data-testid="mail-staff-login-link">
            Clinic staff log in here
          </Link>
        ) : (
          'Pet owners open Mail from their clinic’s portal.'
        )}
      </Typography>
    </PublicPage>
  );
}

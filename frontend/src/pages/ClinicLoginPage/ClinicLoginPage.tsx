import './ClinicLoginPage.css';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import { Link as RouterLink, Navigate, useNavigate } from 'react-router';
import type { LoginCredentials } from '../../components/LoginForm/LoginForm.types';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { LoginForm } from '../../components/LoginForm';
import { STAFF_DEMO_ACCOUNTS } from '../../lib/demoAccounts';
import { DemoCallout } from '../../components/DemoCallout';
import { PublicPage } from '../../components/PublicPage';

export function ClinicLoginPage() {
  const { status, user, login } = useAuth();
  const navigate = useNavigate();

  if (status === 'authenticated' && user && user.role !== 'owner')
    return <Navigate to={homeFor(user)} replace />;

  async function onSubmit(values: LoginCredentials) {
    const me = await login(values);
    void navigate(homeFor(me), { replace: true });
  }

  return (
    <PublicPage className="clinic-login-page" testId="clinic-login-page">
      <Typography className="title" variant="h4" component="h1">
        Log in
      </Typography>
      <DemoCallout />
      <LoginForm onSubmit={onSubmit} demoAccounts={STAFF_DEMO_ACCOUNTS} />
      <Typography variant="body2" className="hint">
        <Link component={RouterLink} to="/signup" data-testid="signup-link">
          Create a clinic
        </Link>
      </Typography>
    </PublicPage>
  );
}

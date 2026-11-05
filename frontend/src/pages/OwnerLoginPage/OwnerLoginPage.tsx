import './OwnerLoginPage.css';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { getClinicOptions } from '../../api/generated/@tanstack/react-query.gen';
import type { LoginCredentials } from '../../components/auth/LoginForm/LoginForm.types';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { LoginForm } from '../../components/auth/LoginForm';
import { DemoCallout } from '../components/DemoCallout';
import { PublicPage } from '../../components/layout/PublicPage';
import { ownerPath } from '../../app/paths';

export function OwnerLoginPage() {
  const { clinicSlug = '' } = useParams();
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const { status, user, login } = useAuth();
  const navigate = useNavigate();

  if (status === 'authenticated' && user && user.role === 'owner' && user.clinicSlug === clinicSlug) {
    return <Navigate to={homeFor(user)} replace />;
  }

  async function onSubmit(values: LoginCredentials) {
    const me = await login({ clinicSlug, ...values });
    void navigate(homeFor(me), { replace: true });
  }

  return (
    <PublicPage
      className="owner-login-page"
      testId="login-page"
      brand={clinic.isSuccess ? 'Pet Portal' : null}
    >
      {clinic.isPending && <LoadingState label="Loading clinic" />}
      {clinic.isError && (
        <ErrorState message="There is no clinic at this address. Check the link your clinic gave you." />
      )}
      {clinic.isSuccess && (
        <>
          <Typography className="title" variant="h4" component="h1" data-testid="login-clinic-name">
            {clinic.data.name}
          </Typography>
          <DemoCallout />
          {!clinic.data.isActive && (
            <Alert severity="warning" data-testid="clinic-inactive">
              This clinic is no longer active.
            </Alert>
          )}
          <LoginForm
            onSubmit={onSubmit}
            disabled={!clinic.data.isActive}
            demoPortal="owner"
            clinicSlug={clinicSlug}
          />
          {clinic.data.isActive && (
            <Typography className="hint" variant="body2">
              <Link component={RouterLink} to={ownerPath.register(clinicSlug)} data-testid="register-link">
                Create an account
              </Link>
            </Typography>
          )}
        </>
      )}
    </PublicPage>
  );
}

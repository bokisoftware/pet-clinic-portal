import './LoginLinkPage.css';
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import { PUBLIC } from '../../app/paths';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { PublicPage } from '../../components/layout/PublicPage';
import { LoadingState } from '../../components/ui/LoadingState';

export function LoginLinkPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(token === '');
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    loginWithToken(token)
      .then((me) => navigate(homeFor(me), { replace: true }))
      .catch(() => setFailed(true));
  }, [token, loginWithToken, navigate]);

  return (
    <PublicPage className="login-link-page" testId="login-link-page">
      <Typography className="title" variant="h4" component="h1">
        Logging you in
      </Typography>
      {failed ? (
        <Alert severity="error" data-testid="login-link-failed">
          This login link no longer works. Links work once, for 15 minutes.{' '}
          <Link component={RouterLink} to={PUBLIC.clinicLogin} underline="always">
            Ask for a new one
          </Link>
        </Alert>
      ) : (
        <LoadingState label="Logging in" />
      )}
    </PublicPage>
  );
}

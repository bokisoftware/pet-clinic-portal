import './DemoStartPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, Navigate, useNavigate } from 'react-router';
import { errorMessage } from '../../api/problems';
import { useQuery } from '@tanstack/react-query';
import { getDemoConfigOptions } from '../../api/generated/@tanstack/react-query.gen';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { TurnstileWidget } from '../components/TurnstileWidget';
import { PublicPage } from '../../components/layout/PublicPage';
import { PUBLIC } from '../../app/paths';

export function DemoStartPage() {
  const config = useQuery({ ...getDemoConfigOptions(), staleTime: Infinity, retry: 1 });
  const { status, user, startDemo } = useAuth();
  const navigate = useNavigate();
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === 'authenticated' && user?.demo) return <Navigate to={homeFor(user)} replace />;

  const siteKey = config.data?.turnstileSiteKey ?? null;
  const resetHour = String(config.data?.resetHourUtc ?? 3).padStart(2, '0');
  const leaseMinutes = config.data?.leaseMinutes ?? 10;

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const me = await startDemo(token ?? undefined);
      void navigate(homeFor(me), { replace: true });
    } catch (failure) {
      setError(errorMessage(failure, 'The demo could not start. Try again.'));
      setBusy(false);
    }
  }

  const facts = [
    `Closes after ${leaseMinutes} minutes without a click and resets. Every clinic is rebuilt at ${resetHour}:00 UTC.`,
    'Stay in one browser. Another browser or device gets a different clinic.',
    'The data is fictional. Do not enter real personal or medical information.',
  ];

  return (
    <PublicPage className="demo-start-page" testId="demo-start-page" width="sm" layout="document">
      <Typography className="title" variant="h4" component="h1">
        Demo
      </Typography>
      <Typography variant="body1" className="lead" data-testid="demo-lead">
        A practice clinic with a year of history. Switch between vet, pet owner and admin from the top bar.
      </Typography>
      {siteKey && <TurnstileWidget siteKey={siteKey} onToken={setToken} />}
      {error && (
        <Alert severity="error" data-testid="demo-start-error">
          {error}
        </Alert>
      )}
      <Stack className="actions">
        <Button
          variant="contained"
          size="large"
          className="start"
          onClick={() => void start()}
          disabled={busy || (siteKey !== null && token === null)}
          data-testid="start-demo-button"
        >
          {busy ? 'Opening the clinic' : 'Open the demo'}
        </Button>
      </Stack>

      <ul className="facts" data-testid="demo-notice">
        {facts.map((fact) => (
          <Typography key={fact} variant="body2" component="li" className="fact">
            {fact}
          </Typography>
        ))}
      </ul>

      <Typography variant="body2" className="hint">
        <Link component={RouterLink} to={PUBLIC.demoAi} data-testid="demo-ai-link">
          What the AI does
        </Link>
        {' · '}
        <Link component={RouterLink} to={PUBLIC.demoHow} data-testid="how-demo-works-link">
          How the demo works
        </Link>
        {' · '}
        <Link component={RouterLink} to={PUBLIC.privacy} data-testid="privacy-link">
          Privacy
        </Link>
        {' · '}
        <Link component={RouterLink} to={PUBLIC.clinicLogin} data-testid="demo-back-to-login">
          Log in instead
        </Link>
      </Typography>
    </PublicPage>
  );
}

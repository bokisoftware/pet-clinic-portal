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
import { STEPS } from './DemoStartPage.constants';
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
    {
      title: 'A practice clinic, only for this visit',
      body: 'It has two vets, five pet owners and a year of visits, records and invoices. There is no account to create, and nobody else sees what you change.',
    },
    {
      title: `Yours while you use it`,
      body: `The clinic closes after ${leaseMinutes} minutes without a click and is wiped back to its starting data. Every clinic is also rebuilt each night at ${resetHour}:00 UTC.`,
    },
    {
      title: 'One browser, every role',
      body: 'Switch roles in the top bar instead of opening the demo again. A second browser or device gets a different clinic, so the two would never see each other.',
    },
    {
      title: 'Fictional data',
      body: "Don't enter real personal or medical information. Payments are simulated and no email is sent.",
    },
  ];

  return (
    <PublicPage className="demo-start-page" testId="demo-start-page" width="md" layout="document">
      <Typography className="title" variant="h4" component="h1">
        Open the demo
      </Typography>
      <Typography variant="body1" className="lead" data-testid="demo-lead">
        One click opens a practice clinic. Play the vet, the pet owner and the admin in this browser: the
        switch in the top bar changes who you are.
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

      <section className="section" aria-labelledby="demo-steps-title">
        <ol className="steps" data-testid="demo-steps">
          {STEPS.map((step, index) => (
            <li key={step.title} className="step">
              <span className="number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="step-text">
                <Typography variant="subtitle1" component="h3" className="step-title">
                  {step.title}
                </Typography>
                <Typography variant="body2" className="step-body">
                  {step.body}
                </Typography>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="section" aria-labelledby="demo-facts-title">
        <Typography variant="h6" component="h2" id="demo-facts-title">
          Good to know
        </Typography>
        <ul className="facts" data-testid="demo-notice">
          {facts.map((fact) => (
            <li key={fact.title} className="fact">
              <div className="step-text">
                <Typography variant="subtitle2" component="h3" className="step-title">
                  {fact.title}
                </Typography>
                <Typography variant="body2" className="step-body">
                  {fact.body}
                </Typography>
              </div>
            </li>
          ))}
        </ul>
      </section>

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

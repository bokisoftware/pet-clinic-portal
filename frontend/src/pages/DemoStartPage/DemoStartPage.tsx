import './DemoStartPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ClinicIcon from '@mui/icons-material/LocalHospitalOutlined';
import ResetIcon from '@mui/icons-material/RestartAltOutlined';
import ShieldIcon from '@mui/icons-material/ShieldOutlined';
import { Link as RouterLink, Navigate, useNavigate } from 'react-router';
import { errorMessage } from '../../api/client';
import { useQuery } from '@tanstack/react-query';
import { getDemoConfigOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { PublicPage } from '../../components/PublicPage';

const STEPS: { title: string; body: string }[] = [
  {
    title: 'You start as the vet',
    body: 'You are Dr. Mary Johnson, who runs the clinic. A short tour shows where everything is.',
  },
  {
    title: 'Switch to the pet owner',
    body: 'Susan Davis owns Biscuit and Miso. One click in the top bar, and you book visits, pay invoices and message the clinic as Susan.',
  },
  {
    title: 'Follow a scenario',
    body: 'Help in the top bar lists five things to try, from a visit to a paid invoice. Each one ticks itself off as you go.',
  },
  {
    title: 'Try the AI',
    body: 'Visit notes, records import, the owner assistant, inbox triage and more. Each visit has a set number of AI requests.',
  },
];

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
  const leaseHours = Math.round((config.data?.leaseMinutes ?? 120) / 60);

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
      icon: <ClinicIcon />,
      title: 'A clinic of your own',
      body: 'Two vets, five pet owners and a year of visits, records and invoices. Nobody else sees what you change.',
    },
    {
      icon: <ResetIcon />,
      title: `Yours for ${leaseHours} hours`,
      body: `The clinic stays yours until ${leaseHours} hours after your last click and resets every night at ${resetHour}:00 UTC.`,
    },
    {
      icon: <ShieldIcon />,
      title: 'Fictional data',
      body: "Don't enter real personal or medical information. Payments are simulated and no email is sent.",
    },
  ];

  return (
    <PublicPage className="demo-start-page" testId="demo-start-page" width="md" layout="document">
      <Typography className="title" variant="h4" component="h1">
        Try the demo
      </Typography>
      <Typography variant="body1" className="lead">
        Look around a working vet clinic from both sides, the vet and the pet owner. No sign-up.
      </Typography>

      <section className="section" aria-labelledby="demo-steps-title">
        <Typography variant="h6" component="h2" id="demo-steps-title">
          How it goes
        </Typography>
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
              <span className="fact-icon" aria-hidden="true">
                {fact.icon}
              </span>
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
          {busy ? 'Preparing your clinic' : 'Start the demo'}
        </Button>
        <Typography variant="body2" className="hint">
          <Link component={RouterLink} to="/demo/ai" data-testid="demo-ai-link">
            What the AI does
          </Link>
          {' · '}
          <Link component={RouterLink} to="/demo/how-it-works" data-testid="how-demo-works-link">
            How the demo works
          </Link>
          {' · '}
          <Link component={RouterLink} to="/privacy" data-testid="privacy-link">
            Privacy
          </Link>
          {' · '}
          <Link component={RouterLink} to="/" data-testid="demo-back-to-login">
            Log in instead
          </Link>
        </Typography>
      </Stack>
    </PublicPage>
  );
}

import './LandingPage.css';
import PetsIcon from '@mui/icons-material/Pets';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, Navigate } from 'react-router';
import { PUBLIC } from '../../app/paths';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { LandingArt } from './LandingArt';

export function LandingPage() {
  const { status, user } = useAuth();
  if (status === 'authenticated' && user) return <Navigate to={homeFor(user)} replace />;
  return (
    <div className="landing-page" data-testid="landing-page">
      <svg className="decor top" viewBox="0 0 240 72" aria-hidden="true">
        <path d="M0 72 48 0M24 72 72 0M48 72 96 0M72 72 120 0M96 72 144 0M120 72 168 0M144 72 192 0M168 72 216 0M192 72 240 0" />
      </svg>
      <svg className="decor corner" viewBox="0 0 280 280" aria-hidden="true">
        <circle cx="280" cy="280" r="120" />
        <circle cx="280" cy="280" r="190" />
        <circle cx="280" cy="280" r="260" />
      </svg>
      <header className="bar">
        <span className="brand">
          <PetsIcon fontSize="small" />
          Pet Portal
        </span>
        <nav className="bar-actions" aria-label="Account">
          <Button component={RouterLink} to={PUBLIC.clinicLogin} data-testid="landing-login">
            Log in
          </Button>
          <Button component={RouterLink} to={PUBLIC.signup} variant="outlined" data-testid="landing-signup">
            Create a clinic
          </Button>
        </nav>
      </header>
      <main className="hero">
        <div className="words">
          <span className="rule" aria-hidden="true" />
          <Typography component="h1" className="headline">
            Pet Portal
          </Typography>
          <div className="hero-actions">
            <Button
              component={RouterLink}
              to={PUBLIC.demo}
              variant="contained"
              size="large"
              data-testid="landing-demo"
            >
              Explore a sample clinic
            </Button>
            <Typography variant="body2" className="note">
              No sign-up
            </Typography>
          </div>
        </div>
        <div className="panel">
          <LandingArt />
        </div>
      </main>
      <footer className="foot">
        <nav className="foot-links" aria-label="More">
          <Link component={RouterLink} to={PUBLIC.demoHow} variant="body2">
            How the demo works
          </Link>
          <Link component={RouterLink} to={PUBLIC.demoAi} variant="body2">
            AI
          </Link>
          <Link component={RouterLink} to={PUBLIC.privacy} variant="body2">
            Privacy
          </Link>
        </nav>
      </footer>
    </div>
  );
}

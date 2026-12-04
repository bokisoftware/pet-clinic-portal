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

const SOURCE_URL = 'https://github.com/bokisoftware/pet-clinic-portal';

export function LandingPage() {
  const { status, user } = useAuth();
  if (status === 'authenticated' && user) return <Navigate to={homeFor(user)} replace />;
  return (
    <div className="landing-page" data-testid="landing-page">
      <div className="stage">
        <LandingArt className="backdrop" />
        <header className="bar">
          <span className="brand">
            <PetsIcon fontSize="small" />
            Pet Portal
          </span>
          <nav className="bar-actions" aria-label="Account">
            <Button component={RouterLink} to={PUBLIC.clinicLogin} data-testid="landing-login">
              Log in
            </Button>
            <Button
              component={RouterLink}
              to={PUBLIC.signup}
              variant="outlined"
              className="signup"
              data-testid="landing-signup"
            >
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
        </main>
      </div>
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
          <Link href={SOURCE_URL} variant="body2" data-testid="landing-source">
            Source code
          </Link>
        </nav>
      </footer>
    </div>
  );
}

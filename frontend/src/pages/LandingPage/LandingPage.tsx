import './LandingPage.css';
import PetsIcon from '@mui/icons-material/Pets';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, Navigate } from 'react-router';
import { PUBLIC } from '../../app/paths';
import photo from '../../assets/landing/vet-with-dog.jpg';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';

const PHOTO_SOURCE =
  'https://commons.wikimedia.org/wiki/File:Close-up_of_a_veterinarian_examining_a_maltese_dog_with_a_stethoscope._(51687314898).jpg';

export function LandingPage() {
  const { status, user } = useAuth();
  if (status === 'authenticated' && user) return <Navigate to={homeFor(user)} replace />;
  return (
    <div className="landing-page" data-testid="landing-page">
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
          <Typography className="lead">Software for vet clinics and their pet owners.</Typography>
          <ul className="topics" aria-label="What it covers">
            <li>Appointments</li>
            <li>Records</li>
            <li>Messages</li>
            <li>Invoices</li>
          </ul>
          <div className="hero-actions">
            <Button
              component={RouterLink}
              to={PUBLIC.demo}
              variant="contained"
              size="large"
              data-testid="landing-demo"
            >
              Open the demo
            </Button>
          </div>
        </div>
        <div className="picture">
          <svg className="dots" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <pattern id="landing-dots" width="12" height="12" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.4" />
              </pattern>
            </defs>
            <rect width="120" height="120" fill="url(#landing-dots)" />
          </svg>
          <span className="frame" aria-hidden="true" />
          <img
            className="photo"
            src={photo}
            alt="A vet in blue scrubs listening to a small white dog with a stethoscope"
            width={1920}
            height={1282}
            data-testid="landing-photo"
          />
          <span className="block" aria-hidden="true" />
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
        <Typography variant="caption">
          Photo:{' '}
          <Link href={PHOTO_SOURCE} target="_blank" rel="noopener noreferrer" color="inherit">
            Nenad Stojkovic
          </Link>
          , CC BY 2.0
        </Typography>
      </footer>
    </div>
  );
}

import './LandingPage.css';
import PetsIcon from '@mui/icons-material/Pets';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, Navigate } from 'react-router';
import { PUBLIC } from '../../app/paths';
import clinicSchedule from '../../assets/landing/clinic-schedule.png';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { FEATURES } from './LandingPage.constants';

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
      <main>
        <section className="hero">
          <Typography component="h1" className="headline">
            One place for a vet clinic and its pet owners
          </Typography>
          <Typography className="lead">
            Appointments, records, messages and invoices. The clinic works in one portal, pet owners in
            another, and both see the same visit.
          </Typography>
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
            <Button component={RouterLink} to={PUBLIC.clinicLogin} size="large">
              Log in
            </Button>
          </div>
          <img
            className="shot"
            src={clinicSchedule}
            alt="The clinic’s weekly schedule with booked visits"
            width={1280}
            height={800}
          />
        </section>
        <section className="features" aria-label="What it does">
          {FEATURES.map((feature) => (
            <article key={feature.id} className="feature" data-testid="landing-feature">
              <div className="words">
                <Typography variant="h5" component="h2">
                  {feature.title}
                </Typography>
                <Typography className="text">{feature.text}</Typography>
              </div>
              <img
                className={feature.phone ? 'shot phone' : 'shot'}
                src={feature.image}
                alt={feature.alt}
                loading="lazy"
              />
            </article>
          ))}
        </section>
      </main>
      <footer className="foot">
        <Typography variant="body2">The demo data is fictional.</Typography>
        <nav className="foot-links" aria-label="More">
          <Link component={RouterLink} to={PUBLIC.demoAi} variant="body2">
            What the AI does
          </Link>
          <Link component={RouterLink} to={PUBLIC.demoHow} variant="body2">
            How the demo works
          </Link>
          <Link component={RouterLink} to={PUBLIC.privacy} variant="body2">
            Privacy
          </Link>
        </nav>
      </footer>
    </div>
  );
}

import './HowDemoWorksPage.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { SCENARIOS } from '../../lib/scenarios';
import { PublicPage } from '../../components/PublicPage';

const SECTIONS: { title: string; body: string; link?: { to: string; label: string } }[] = [
  {
    title: 'Your own clinic',
    body: 'You get a private clinic with two vets, five pet owners and a year of visits, records and invoices. Nobody else sees what you change.',
  },
  {
    title: 'Both sides',
    body: 'You start as Dr. Maya Lindqvist, the vet. Switch to Sam Rivera, who owns Biscuit and Miso, from the bar at the top, and back again.',
  },
  {
    title: 'Help on the way',
    body: 'Help in the top bar has a short tour of each screen and guided scenarios that tick themselves off as you go.',
  },
  {
    title: 'How long it lasts',
    body: 'The clinic is yours until two hours after your last click. Every clinic resets at 03:00 UTC.',
  },
  {
    title: 'AI features',
    body: 'Each visitor has a number of AI requests. When they run out, AI features answer with canned text instead.',
    link: { to: '/demo/ai', label: 'See every AI feature and where to find it' },
  },
  {
    title: 'Data',
    body: "Everything is fictional. Don't enter real personal or medical information. Payments are simulated and no email is sent.",
  },
];

export function HowDemoWorksPage() {
  return (
    <PublicPage className="how-demo-works-page" testId="how-demo-works-page" width="sm" layout="document">
      <Typography variant="h4" component="h1">
        How the demo works
      </Typography>
      {SECTIONS.map((section) => (
        <section key={section.title} className="section">
          <Typography variant="h6" component="h2">
            {section.title}
          </Typography>
          <Typography variant="body1" className="body">
            {section.body}
          </Typography>
          {section.link && (
            <Link component={RouterLink} to={section.link.to} className="more" data-testid="how-ai-features">
              {section.link.label}
            </Link>
          )}
        </section>
      ))}
      <section className="section">
        <Typography variant="h6" component="h2">
          Things to try
        </Typography>
        <ul className="list">
          {SCENARIOS.map((scenario) => (
            <li key={scenario.id}>
              <Typography variant="body1" className="body">
                <strong>{scenario.title}.</strong> {scenario.summary}
              </Typography>
            </li>
          ))}
        </ul>
      </section>
      <Stack direction="row" className="actions">
        <Button component={RouterLink} to="/demo" variant="contained" data-testid="how-start-demo">
          Start the demo
        </Button>
        <Link component={RouterLink} to="/privacy" className="privacy">
          Privacy
        </Link>
      </Stack>
    </PublicPage>
  );
}

import './HowDemoWorksPage.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { PublicPage } from '../../components/layout/PublicPage';
import { PUBLIC } from '../../app/paths';

const SECTIONS: Section[] = [
  {
    title: 'Your demo clinic',
    body: 'When you start the demo, you receive a private demo clinic with two vets, 120 patients and a full history of visits, records and invoices. You begin as a vet and can switch to a pet owner or the administrator of the same clinic from the top bar. Your clinic is not visible to other visitors.',
  },
  {
    title: 'Session length',
    body: 'A demo session ends after ten minutes of inactivity, and the clinic is restored to its original state. You can start a new session at any time.',
  },
  {
    title: 'One browser per session',
    body: 'A demo session is tied to the browser in which it was started. Starting the demo in another browser or on another device opens a separate clinic.',
  },
  {
    title: 'AI features',
    body: 'AI features are fully functional in the demo. Each session includes a limited number of AI responses, and the number remaining is shown in the top bar. Once the limit is reached, AI features display sample responses, which are labelled as such.',
    link: { to: '/demo/ai', label: 'AI features' },
  },
  {
    title: 'Sample data',
    body: 'All people, pets and clinics in the demo are fictional. Payments are simulated and no card is charged. Emails are not delivered; they are collected in a demo inbox that you can open from the Guide.',
  },
  {
    title: 'Limitations',
    body: 'File uploads, password changes, and creating or deactivating clinics are not available in the demo.',
  },
];

type Section = { title: string; body: string; link?: { to: string; label: string } };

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
      <Stack direction="row" className="actions">
        <Button component={RouterLink} to={PUBLIC.demo} variant="contained" data-testid="how-start-demo">
          Open the demo
        </Button>
        <Link component={RouterLink} to={PUBLIC.privacy} className="privacy">
          Privacy
        </Link>
      </Stack>
    </PublicPage>
  );
}

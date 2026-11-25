import './HowDemoWorksPage.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { TUTORIALS } from '../../lib/guide';
import { PublicPage } from '../../components/layout/PublicPage';
import { SECTIONS } from './HowDemoWorksPage.constants';
import { PUBLIC } from '../../app/paths';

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
          Walkthroughs in the guide
        </Typography>
        <ul className="list">
          {TUTORIALS.map((scenario) => (
            <li key={scenario.id}>
              <Typography variant="body1" className="body">
                <strong>{scenario.title}.</strong> {scenario.summary}
              </Typography>
            </li>
          ))}
        </ul>
      </section>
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

import './AiFeaturesPage.css';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { PublicPage } from '../../components/layout/PublicPage';
import { ROLE_LABEL, AI_FEATURES, EXPLAINERS, MODEL_NOTES } from './AiFeaturesPage.constants';
import { PUBLIC } from '../../app/paths';

export function AiFeaturesPage() {
  return (
    <PublicPage className="ai-features-page" testId="ai-features-page" width="sm" layout="document">
      <Typography variant="h4" component="h1">
        AI in this app
      </Typography>
      <Typography variant="body1" className="lead">
        How the AI features work, what happens to your data, how to turn them off, and where each one lives.
      </Typography>
      {EXPLAINERS.map((explainer) => (
        <section key={explainer.id} className="section" data-testid={`ai-explainer-${explainer.id}`}>
          <Typography variant="h6" component="h2">
            {explainer.title}
          </Typography>
          <ul className="list">
            {explainer.points.map((point) => (
              <li key={point}>
                <Typography variant="body1" className="body">
                  {point}
                </Typography>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Typography variant="h6" component="h2">
        Every AI feature
      </Typography>
      <ul className="features" aria-label="AI features">
        {AI_FEATURES.map((feature) => (
          <li key={feature.title} className="feature" data-testid="ai-feature">
            <Stack direction="row" className="feature-head">
              <Typography variant="subtitle1" component="h2" className="feature-title">
                {feature.title}
              </Typography>
              <Chip size="small" label={ROLE_LABEL[feature.role]} className={`role role-${feature.role}`} />
            </Stack>
            <Typography variant="body2" className="where">
              {feature.where}
            </Typography>
            <Typography variant="body1" className="body">
              {feature.body}
            </Typography>
          </li>
        ))}
      </ul>
      <section className="section">
        <Typography variant="h6" component="h2">
          In the demo
        </Typography>
        <ul className="list">
          {MODEL_NOTES.map((note) => (
            <li key={note}>
              <Typography variant="body1" className="body">
                {note}
              </Typography>
            </li>
          ))}
        </ul>
      </section>
      <Stack direction="row" className="actions">
        <Button component={RouterLink} to={PUBLIC.demo} variant="contained" data-testid="ai-start-demo">
          Open the demo
        </Button>
        <Link component={RouterLink} to={PUBLIC.demoHow} className="how">
          How the demo works
        </Link>
      </Stack>
    </PublicPage>
  );
}

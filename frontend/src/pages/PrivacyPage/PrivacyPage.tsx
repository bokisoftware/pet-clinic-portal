import './PrivacyPage.css';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { PublicPage } from '../../components/layout/PublicPage';
import { useQuery } from '@tanstack/react-query';
import { getDemoConfigOptions } from '../../api/generated/@tanstack/react-query.gen';
import { builtWith, sections } from './PrivacyPage.helpers';
import { PUBLIC } from '../../app/paths';

export type Section = { title: string; body: string[] };

export type SiteSetup = { humanCheck: boolean; pageCounts: boolean; errorReports: boolean };

export function PrivacyPage() {
  const config = useQuery({ ...getDemoConfigOptions(), staleTime: Infinity, retry: 1 });
  const humanCheck = Boolean(config.data?.turnstileSiteKey);
  return (
    <PublicPage className="privacy-page" testId="privacy-page" width="md" layout="document">
      <Typography variant="h4" component="h1">
        Privacy
      </Typography>
      {sections({ humanCheck, ...builtWith(import.meta.env) }).map((section) => (
        <section key={section.title} className="section">
          <Typography variant="h6" component="h2">
            {section.title}
          </Typography>
          {section.body.map((paragraph) => (
            <Typography key={paragraph} variant="body1" className="paragraph">
              {paragraph}
            </Typography>
          ))}
        </section>
      ))}
      <Typography variant="body2">
        <Link component={RouterLink} to={PUBLIC.demo}>
          Back to the demo
        </Link>
      </Typography>
    </PublicPage>
  );
}

import './PrivacyPage.css';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { PublicPage } from '../../components/PublicPage';
import { useQuery } from '@tanstack/react-query';
import { getDemoConfigOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { type Section } from './PrivacyPage.types';

function sections(humanCheck: boolean): Section[] {
  return [
    {
      title: 'Who runs this',
      body: [
        'Pet Portal is a non-commercial portfolio project. Nothing here is sold, and the clinics, vets, pet owners and pets are fictional.',
      ],
    },
    {
      title: 'What is processed',
      body: [
        'The demo stores a salted hash of your network, not your IP address, to limit how many sandboxes and AI requests one network can use. Signing up a clinic keeps your IP address for about an hour to limit sign-ups from one address.',
        ...(humanCheck
          ? [
              'Starting the demo runs Cloudflare Turnstile, a human check that sees your IP address and browser.',
            ]
          : []),
        'One cookie keeps you signed in to your sandbox. It is needed for the demo to work. There are no analytics and no tracking cookies.',
        'What you type into the assistant, visit notes, "Refine with AI", records import and message replies is sent to OpenRouter to produce an answer. Only model providers that neither store nor train on prompts are used.',
        'Anything you enter in your sandbox clinic stays in that sandbox.',
      ],
    },
    {
      title: 'How long',
      body: [
        'Every sandbox, with everything entered in it, and the per-network counters are deleted at the nightly reset at 03:00 UTC. Request logs record the hash of your network and no request bodies.',
      ],
    },
    {
      title: 'Your data',
      body: [
        "Please don't enter real personal or medical information. Anything entered in a sandbox is deleted at the next nightly reset.",
      ],
    },
  ];
}

export function PrivacyPage() {
  const config = useQuery({ ...getDemoConfigOptions(), staleTime: Infinity, retry: 1 });
  const humanCheck = Boolean(config.data?.turnstileSiteKey);
  return (
    <PublicPage className="privacy-page" testId="privacy-page" width="md" layout="document">
      <Typography variant="h4" component="h1">
        Privacy
      </Typography>
      {sections(humanCheck).map((section) => (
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
        <Link component={RouterLink} to="/">
          Back to the demo
        </Link>
      </Typography>
    </PublicPage>
  );
}

import './AiFeaturesPage.css';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { PublicPage } from '../../components/PublicPage';

export type AiFeatureRole = 'owner' | 'vet' | 'admin' | 'api';

export type AiFeature = { title: string; where: string; role: AiFeatureRole; body: string };

const ROLE_LABEL: Record<AiFeatureRole, string> = {
  owner: 'Pet owner',
  vet: 'Vet',
  admin: 'Admin',
  api: 'Every booking',
};

export const AI_FEATURES: readonly AiFeature[] = [
  {
    title: 'Assistant with sources',
    where: 'Owner › Assistant',
    role: 'owner',
    body: "Answers questions from the clinic's knowledge base and the pet's own records, and cites what it used.",
  },
  {
    title: 'Pre-visit preparation',
    where: 'Owner › Appointments',
    role: 'owner',
    body: 'A short list of what to bring and note down before an upcoming visit, built from the booking reason.',
  },
  {
    title: 'Explain a record',
    where: 'Owner › Pet › Records',
    role: 'owner',
    body: 'Lab results, imaging and visit notes get an "Explain" link that puts the medical wording into plain words.',
  },
  {
    title: 'Booking triage',
    where: 'Every booking, in the api',
    role: 'api',
    body: 'Each new appointment reason is read for red flags and marked routine or urgent for the clinic.',
  },
  {
    title: 'Patient history summary',
    where: 'Vet › Patient, and the appointment brief',
    role: 'vet',
    body: 'A synopsis of the whole file before the visit, refreshed when records change.',
  },
  {
    title: 'Refine and draft visit notes',
    where: 'Vet › Appointment › Visit notes',
    role: 'vet',
    body: 'Quick notes become a clean clinical note (prose or SOAP) or a structured visit record to review and save.',
  },
  {
    title: 'Dictation',
    where: 'Vet › Appointment › Visit notes',
    role: 'vet',
    body: "The microphone button writes speech into the raw notes using the browser's own speech recognition. No model, no cost.",
  },
  {
    title: 'Home-care instructions',
    where: 'Vet › Completed visit',
    role: 'vet',
    body: 'A draft of take-home instructions for the owner, from the visit record, for the vet to edit and send.',
  },
  {
    title: 'Records import from a PDF',
    where: 'Vet › Patient › ⋮ › Import',
    role: 'vet',
    body: 'A referral letter or lab report becomes records to review before they are saved.',
  },
  {
    title: 'Inbox triage and quick replies',
    where: 'Vet › Inbox, both thread views',
    role: 'vet',
    body: 'New owner messages are sorted by urgency and come with suggested short replies.',
  },
  {
    title: 'Draft a reply',
    where: 'Vet › Inbox',
    role: 'vet',
    body: 'A full reply drafted from the thread and the pet’s records, edited by the vet before sending.',
  },
  {
    title: 'Draft a campaign with AI',
    where: 'Vet › Campaigns',
    role: 'vet',
    body: 'A campaign’s name, subject, text, button and audience written from a one-line goal such as “remind owners whose vaccination is due”, for the clinic manager to check before it goes out. Admins have it too.',
  },
  {
    title: 'Article drafts',
    where: 'Admin › Knowledge',
    role: 'admin',
    body: 'A first draft of a knowledge-base article from its title, embedded for the assistant once published.',
  },
  {
    title: 'Weekly briefing',
    where: 'Admin › Overview',
    role: 'admin',
    body: "The week's numbers turned into a few sentences, each tied to the figure it came from.",
  },
  {
    title: 'Analytics questions',
    where: 'Admin › Analytics',
    role: 'admin',
    body: 'Questions in plain words answered from the clinic’s data through a read-only query tool.',
  },
  {
    title: 'Dashboard analysis',
    where: 'Admin › Analytics',
    role: 'admin',
    body: 'The dashboard’s figures read for what stands out; each point lights up the tile or chart it rests on and suggests questions to ask next.',
  },
];

const MODEL_NOTES: string[] = [
  'The api talks either to a local llama.cpp server or to OpenRouter, whichever the stack is configured for.',
  'Each demo session has a budget of AI requests; the bar at the top counts them down.',
  'When the budget is spent or the model fails, the feature answers with canned text and says so.',
  'Every prompt lives in backend/src/common/ai/prompts, one file per agent.',
  'Dictation runs in the browser and uses no model at all.',
];

export function AiFeaturesPage() {
  return (
    <PublicPage className="ai-features-page" testId="ai-features-page" width="sm" layout="document">
      <Typography variant="h4" component="h1">
        AI in this app
      </Typography>
      <Typography variant="body1" className="lead">
        Where each AI feature lives and who sees it.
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
          Which model runs where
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
        <Button component={RouterLink} to="/demo" variant="contained" data-testid="ai-start-demo">
          Start the demo
        </Button>
        <Link component={RouterLink} to="/demo/how-it-works" className="how">
          How the demo works
        </Link>
      </Stack>
    </PublicPage>
  );
}

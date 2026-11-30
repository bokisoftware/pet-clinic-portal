import type { AiFeatureRole, AiFeature, Explainer } from './AiFeaturesPage.types';

export const ROLE_LABEL: Record<AiFeatureRole, string> = {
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
    body: "Answers from the clinic's articles and the pet's records, with sources.",
  },
  {
    title: 'Pre-visit preparation',
    where: 'Owner › Appointments',
    role: 'owner',
    body: 'What to bring and note down before a visit.',
  },
  {
    title: 'Explain a record',
    where: 'Owner › Pet › Records',
    role: 'owner',
    body: 'Lab results, imaging and visit notes in plain words.',
  },
  {
    title: 'Booking triage',
    where: 'Every booking',
    role: 'api',
    body: 'Reads the reason on each new booking and marks it routine, soon or urgent for the vet.',
  },
  {
    title: 'Patient history summary',
    where: 'Vet › Patient, and the appointment brief',
    role: 'vet',
    body: 'The whole file in a few lines before the visit.',
  },
  {
    title: 'Refine and draft visit notes',
    where: 'Vet › Appointment › Visit notes',
    role: 'vet',
    body: 'Quick notes become a clean note or a visit record to review.',
  },
  {
    title: 'Dictation',
    where: 'Vet › Appointment › Visit notes',
    role: 'vet',
    body: 'Speak your notes and they appear as text. This uses your browser’s speech recognition, not the AI model.',
  },
  {
    title: 'Home-care instructions',
    where: 'Vet › Completed visit',
    role: 'vet',
    body: 'Take-home instructions drafted from the visit, for the vet to edit and send.',
  },
  {
    title: 'Records import from a PDF',
    where: 'Vet › Patient › ⋮ › Import',
    role: 'vet',
    body: 'A referral letter or lab report becomes records to review.',
  },
  {
    title: 'Inbox triage and quick replies',
    where: 'Vet › Inbox, both thread views',
    role: 'vet',
    body: 'Sorts new messages by urgency and suggests short replies.',
  },
  {
    title: 'Draft a reply',
    where: 'Vet › Inbox',
    role: 'vet',
    body: 'A reply drafted from the thread and the pet’s records.',
  },
  {
    title: 'Draft a campaign with AI',
    where: 'Vet › Campaigns',
    role: 'vet',
    body: 'A campaign written from a one-line goal, checked before it goes out.',
  },
  {
    title: 'Article drafts',
    where: 'Admin › Knowledge',
    role: 'admin',
    body: 'A first draft of an article from its title.',
  },
  {
    title: 'Weekly briefing',
    where: 'Admin › Overview',
    role: 'admin',
    body: "The week's numbers in a few sentences.",
  },
  {
    title: 'Analytics questions',
    where: 'Admin › Analytics',
    role: 'admin',
    body: 'Questions in plain words answered from the clinic’s data.',
  },
  {
    title: 'Dashboard analysis',
    where: 'Admin › Analytics',
    role: 'admin',
    body: 'What stands out on the dashboard, tied to the chart it rests on.',
  },
];

export const MODEL_NOTES: string[] = [
  'Each demo visit includes a limited number of AI answers. The bar at the top shows how many are left.',
  'When they run out, or if the AI cannot be reached, a feature shows a prepared example answer and says so.',
];

export const EXPLAINERS: Explainer[] = [
  {
    id: 'how',
    title: 'How it works',
    points: [
      'Every AI feature has a small AI mark next to it. Press the mark to read what that feature does.',
      'The AI only writes a suggestion: a draft, a summary, an answer. A person reads it and decides whether to save or send it.',
      'It is given only what the task needs, for example one pet’s records for a summary of that pet.',
    ],
  },
  {
    id: 'data',
    title: 'What happens to what you type',
    points: [
      'The text is sent to an AI model so that it can write the answer.',
      'Nothing you type is used to train AI.',
      'The model runs either on the same server as this site or at another company. When another company runs it, only companies that promise not to keep your text are used.',
    ],
  },
  {
    id: 'control',
    title: 'Turning it off',
    points: [
      'Every feature has its own switch. A clinic manager and an admin find them under Settings, a pet owner under Account.',
    ],
  },
];

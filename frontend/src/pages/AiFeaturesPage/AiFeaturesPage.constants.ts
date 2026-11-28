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
    where: 'Every booking, in the api',
    role: 'api',
    body: 'Marks each booking reason routine or urgent.',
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
    body: 'Speech to text in the browser. No model.',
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
  'Each demo visit has a number of AI requests; the bar at the top counts them down.',
  'After that, or when the model fails, a feature answers with canned text and says so.',
];

export const EXPLAINERS: Explainer[] = [
  {
    id: 'how',
    title: 'How it works',
    points: [
      'Every AI feature carries a small AI mark. Press it to see what the feature does.',
      'The model gets only what the task needs and writes a draft. A person saves or sends it.',
    ],
  },
  {
    id: 'data',
    title: 'Your data',
    points: [
      'No model is trained on your records, messages or questions.',
      'Hosted models are used only with providers that keep nothing after answering.',
    ],
  },
  {
    id: 'control',
    title: 'Turning it off',
    points: ['A clinic manager, a pet owner and an admin each switch features off in their own settings.'],
  },
];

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
    body: 'Dictated notes are converted to text by the speech recognition built into your browser, not by the AI model.',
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
    body: "A reply drafted from the thread and the pet's records.",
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
    body: "Questions in plain words answered from the clinic's data.",
  },
  {
    title: 'Dashboard analysis',
    where: 'Admin › Analytics',
    role: 'admin',
    body: 'What stands out on the dashboard, tied to the chart it rests on.',
  },
];

export const MODEL_NOTES: string[] = [
  'Each demo session includes a limited number of AI responses. The number remaining is shown in the top bar.',
  'Once the limit is reached, or if the AI service is unavailable, features display sample responses, which are labelled as such.',
];

export const EXPLAINERS: Explainer[] = [
  {
    id: 'how',
    title: 'How it works',
    points: [
      'AI features are marked with an AI label. Select the label to see what the feature does.',
      'AI features produce suggestions such as drafts, summaries and answers. A person reviews each suggestion before it is saved or sent.',
      'Each feature receives only the information it needs for the task, for example the records of one pet.',
    ],
  },
  {
    id: 'data',
    title: 'How your content is handled',
    points: [
      'Content is sent to an AI model to generate the response.',
      'Your content is not used to train AI models.',
      'Depending on how the site is configured, the model runs on our own server or is provided by a third party. We only use third-party providers that do not retain your content.',
    ],
  },
  {
    id: 'control',
    title: 'Turning features off',
    points: [
      'Each feature can be turned off individually. Clinic managers and administrators do this under Settings, pet owners under Account.',
    ],
  },
];

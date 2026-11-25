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

export const MODEL_NOTES: string[] = [
  'The app talks either to a model running on its own server or to a hosted one, whichever it is set up for.',
  'Each demo session has a budget of AI requests; the bar at the top counts them down.',
  'When the budget is spent or the model fails, the feature answers with canned text and says so.',
  'Dictation runs in the browser and uses no model at all.',
];

export const EXPLAINERS: Explainer[] = [
  {
    id: 'how',
    title: 'How an AI feature works',
    points: [
      'Every AI feature carries a small AI mark. Press it to see what the feature does.',
      'When you use one, the app sends the model only what that task needs: the notes you typed, one message thread, or the records of one pet.',
      'The model writes a draft, a summary or an answer. Nothing it writes is saved or sent on its own: a vet checks a note before saving it, and a reply is sent only when someone presses Send.',
      'Answers that rest on records or articles show their sources, so you can check them.',
      'If the model is unavailable, the feature says so and you carry on without it.',
    ],
  },
  {
    id: 'data',
    title: 'Your data is not used to train models',
    points: [
      'Pet Portal does not train any model on your records, messages or questions.',
      'When the app runs its own model, nothing leaves the server.',
      'When it uses a hosted model, requests go only to providers that do not train on them and do not keep them after answering (zero data retention). The app asks for both on every request.',
      'Likely no-shows and weight alerts are statistics computed from the clinic’s own appointments and weights, inside the app.',
    ],
  },
  {
    id: 'control',
    title: 'Turning AI features off',
    points: [
      'In the clinic portal, a clinic manager switches each feature on or off for the whole clinic under Settings, AI features.',
      'In the pet owner portal, each pet owner does the same for their own account under Account, AI features.',
      'In the admin console, each admin does it under Settings.',
      'A feature that is off disappears from the screen, and the server refuses it too.',
    ],
  },
];

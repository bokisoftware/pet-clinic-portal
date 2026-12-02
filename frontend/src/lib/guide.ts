import type { DemoRole, Portal } from '../api/generated';
import { MOUNT, ownerPath } from '../app/paths';
import { toShortId } from '../utils/ids';

const STORAGE_KEY = 'pp-guide';

const listeners = new Set<() => void>();

let run: GuideRun | null = read();

function read(): GuideRun | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed !== 'object' || parsed === null) return null;
    if (!('id' in parsed) || !('index' in parsed)) return null;
    const { id, index } = parsed;
    if (typeof id !== 'string' || typeof index !== 'number') return null;
    return { id, index, started: 0 };
  } catch {
    return null;
  }
}

function write(next: GuideRun | null): void {
  run = next;
  try {
    if (next) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    run = next;
  }
  for (const listener of listeners) listener();
}

export function guideRun(): GuideRun | null {
  return run;
}

export function subscribeGuide(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function startTutorial(id: string, index = 0): void {
  write({ id, index, started: (run?.started ?? 0) + 1 });
}

export function moveTutorial(index: number): void {
  if (run && run.index !== index) write({ ...run, index });
}

export function stopTutorial(): void {
  if (run) write(null);
}

type GuideStepKind = 'show' | 'do';

export type GuideStep = {
  title: string;
  body: string;
  role: DemoRole;
  kind?: GuideStepKind;
  path?: string;
  under?: boolean;
  target?: string;
  inMenu?: boolean;
  tick?: string;
  demoBody?: string;
  demoOnly?: boolean;
  realOnly?: boolean;
  managerOnly?: boolean;
};

export type TutorialGroup = 'basics' | 'clinic' | 'owner' | 'admin' | 'ai';

export type Tutorial = {
  id: string;
  group: TutorialGroup;
  title: string;
  summary: string;
  demoOnly?: boolean;
  steps: GuideStep[];
};

export type GuidePlace = { clinicSlug: string; clinicId?: string | null };

export type GuideRun = { id: string; index: number; started: number };

export type Viewer = { demo: boolean; manager: boolean };

const at = (id: string) => `[data-testid="${id}"]`;
const menu = (id: string): Pick<GuideStep, 'target' | 'inMenu'> => ({ target: at(id), inMenu: true });

export const GROUP_TITLES: Record<TutorialGroup, string> = {
  basics: 'Start here',
  clinic: 'Running the clinic',
  owner: 'As a pet owner',
  admin: 'In the admin console',
  ai: 'AI features',
};

export const GROUPS: TutorialGroup[] = ['basics', 'clinic', 'owner', 'admin', 'ai'];

export const ROLE_HINTS: Record<DemoRole, string> = {
  vet: 'As the vet',
  owner: 'As the pet owner',
  admin: 'As the admin',
};

export function aroundId(portal: Portal): string {
  return `around-${portal}`;
}

export const TUTORIALS: Tutorial[] = [
  {
    id: 'around-vet',
    group: 'basics',
    title: 'Around the clinic portal',
    summary: 'Where everything lives for a vet, screen by screen.',
    steps: [
      {
        role: 'vet',
        title: 'The clinic portal',
        body: "The menu lists every part of the clinic's work. This tour goes through them one by one.",
        demoBody: 'You are Dr. Mary Johnson. Switch to the pet owner or the admin from the top bar.',
      },
      {
        role: 'vet',
        ...menu('nav-today'),
        title: 'Today',
        body: 'Your day: appointments, bookings to confirm, likely no‑shows and invoices to issue.',
      },
      {
        role: 'vet',
        ...menu('nav-schedule'),
        title: 'Schedule',
        body: 'The calendar by day or week, for you or the whole clinic. Book a visit for an owner from here.',
      },
      {
        role: 'vet',
        ...menu('nav-patients'),
        title: 'Patients',
        body: 'Records grouped by category, X-rays and files, weight trends, and records imported from a referral letter.',
      },
      {
        role: 'vet',
        ...menu('nav-inbox'),
        title: 'Inbox',
        body: "Messages from pet owners. AI can draft a reply from the pet's records for you to edit and send.",
      },
      {
        role: 'vet',
        ...menu('nav-billing'),
        title: 'Billing',
        body: 'Each completed visit gets a draft invoice, which is issued a day later. You can issue it sooner here.',
      },
      {
        role: 'vet',
        ...menu('nav-campaigns'),
        managerOnly: true,
        title: 'Campaigns',
        body: 'Send a message to a group of pet owners by email and in the app, and see who opened it.',
      },
      {
        role: 'vet',
        ...menu('nav-settings'),
        title: 'Settings',
        body: 'Your profile, the look of the app, the clinic team and prices, and the switches for every AI feature.',
      },
      {
        role: 'vet',
        target: at('notification-bell'),
        title: 'Notifications',
        body: 'New requests, messages, weight changes and likely no‑shows arrive here as they happen.',
      },
      {
        role: 'vet',
        target: at('demo-guide-button'),
        demoOnly: true,
        title: 'The guide',
        body: 'More walkthroughs like this one: a visit from booking to paid invoice, messages, the AI features and the admin console.',
      },
      {
        role: 'vet',
        target: at('demo-switch-button'),
        demoOnly: true,
        title: 'Play the pet owner',
        body: 'Switch to Susan Davis, who owns Biscuit and Miso, to see the clinic from the other side.',
      },
    ],
  },
  {
    id: 'around-owner',
    group: 'basics',
    title: 'Around the pet owner portal',
    summary: 'What a pet owner sees and can do.',
    steps: [
      {
        role: 'owner',
        title: 'The pet owner portal',
        body: 'What a pet owner sees: their pets, appointments, invoices and messages with the clinic.',
        demoBody: 'You are Susan Davis. Biscuit and Miso are registered at this clinic.',
      },
      {
        role: 'owner',
        ...menu('nav-home'),
        title: 'Home',
        body: 'Upcoming appointments and the vaccinations that are due or overdue.',
      },
      {
        role: 'owner',
        ...menu('nav-pets'),
        title: 'Pets',
        body: "Each pet's records, weight trend, files and visit reports.",
      },
      {
        role: 'owner',
        ...menu('nav-appointments'),
        title: 'Appointments',
        body: 'Book an appointment in a free slot. The clinic confirms it.',
      },
      {
        role: 'owner',
        ...menu('nav-messages'),
        title: 'Messages',
        body: 'Write to the clinic about a pet, with photos.',
      },
      {
        role: 'owner',
        ...menu('nav-assistant'),
        title: 'Assistant',
        body: "Ask about your pet's visits and care. Answers cite the records and articles they come from.",
      },
      {
        role: 'owner',
        ...menu('nav-account'),
        title: 'Account',
        body: 'Your details, the look of the app and the switches for the AI features.',
      },
      {
        role: 'owner',
        target: at('demo-switch-button'),
        demoOnly: true,
        title: 'Switch roles',
        body: 'Go back to the vet or open the admin console at any time.',
      },
    ],
  },
  {
    id: 'around-admin',
    group: 'basics',
    title: 'Around the admin console',
    summary: 'Every clinic, its figures, the articles and the campaigns.',
    steps: [
      {
        role: 'admin',
        title: 'Admin console',
        body: 'You can see every clinic here.',
        demoBody:
          'You are the clinic manager, now as the admin. In the demo the console shows only your demo clinic.',
      },
      {
        role: 'admin',
        ...menu('nav-overview'),
        title: 'Overview',
        body: 'Figures for every clinic for the dates you pick, with a row for each clinic.',
      },
      {
        role: 'admin',
        ...menu('nav-clinics'),
        title: 'Clinics',
        body: 'Every clinic with its team, revenue and insights.',
        demoBody: 'Your demo clinic with its team, patients, revenue and settings.',
      },
      {
        role: 'admin',
        ...menu('nav-knowledge'),
        title: 'Knowledge',
        body: 'Articles the assistant answers from.',
        demoBody:
          'Articles the assistant answers from. Every clinic shares them, so the demo can read them but not change them.',
      },
      {
        role: 'admin',
        ...menu('nav-analytics'),
        title: 'Analytics',
        body: 'Charts for one clinic or all of them, for any dates you pick. AI can point out what changed and answer questions.',
        demoBody:
          'Charts for your demo clinic, for any dates you pick. AI can point out what changed and answer questions.',
      },
      {
        role: 'admin',
        ...menu('nav-campaigns'),
        title: 'Campaigns',
        body: 'Send a message to the pet owners of any clinic by email and in the app, and see who opened it.',
        demoBody:
          "Send a message to your demo clinic's pet owners by email and in the app, and see who opened it.",
      },
      {
        role: 'admin',
        ...menu('nav-administrators'),
        title: 'Administrators',
        body: 'See who has access and invite new admins.',
        demoBody: 'See who has access. In the demo, that is only you.',
      },
      {
        role: 'admin',
        target: at('demo-switch-button'),
        demoOnly: true,
        title: 'Switch roles',
        body: 'Go back to the vet or the pet owner at any time.',
      },
    ],
  },
  {
    id: 'visit',
    group: 'clinic',
    demoOnly: true,
    title: 'A visit, from booking to paid invoice',
    summary: 'Book as the pet owner, confirm and complete as the vet, then pay the invoice.',
    steps: [
      {
        role: 'owner',
        kind: 'do',
        path: 'appointments/new',
        tick: 'visit.booked',
        title: 'Book an appointment',
        body: 'Pick Biscuit or Miso, a vet and a free time, then send the request.',
      },
      {
        role: 'vet',
        kind: 'do',
        path: 'today',
        tick: 'visit.confirmed',
        title: 'Confirm the request',
        body: 'It is under Waiting for confirmation. Press Confirm. The pet owner is notified at once.',
      },
      {
        role: 'vet',
        kind: 'do',
        path: 'schedule',
        tick: 'visit.completed',
        title: 'Complete the visit',
        body: 'Open the appointment in the calendar, write the visit notes and complete it.',
      },
      {
        role: 'vet',
        kind: 'do',
        path: 'billing',
        tick: 'visit.invoiced',
        title: 'Issue the invoice',
        body: 'The completed visit left a draft invoice. Open it and issue it.',
      },
      {
        role: 'owner',
        kind: 'do',
        path: 'invoices',
        tick: 'visit.paid',
        title: 'Pay it',
        body: 'Open the invoice and pay with the test card.',
      },
    ],
  },
  {
    id: 'messages',
    group: 'clinic',
    demoOnly: true,
    title: 'Messages between the pet owner and the clinic',
    summary: 'Write as the pet owner, then answer from the Inbox as the vet. Nothing answers by itself.',
    steps: [
      {
        role: 'owner',
        kind: 'do',
        path: 'messages',
        tick: 'messages.owner',
        title: 'Write to the clinic',
        body: 'Press New message, or open a conversation, and send something about Miso.',
      },
      {
        role: 'vet',
        target: at('notification-bell'),
        path: 'today',
        title: 'The vet is notified',
        body: 'The bell shows the new message the moment it is sent.',
      },
      {
        role: 'vet',
        kind: 'do',
        path: 'inbox',
        tick: 'messages.vet',
        title: 'Answer from the Inbox',
        body: 'Open the conversation and reply. Draft with AI writes a first version you can edit.',
      },
      {
        role: 'owner',
        path: 'messages',
        title: 'Back as the pet owner',
        body: 'The reply is in the conversation and in the bell.',
      },
    ],
  },
  {
    id: 'schedule',
    group: 'clinic',
    title: 'The calendar',
    summary: 'Day and week views, your own or the whole clinic, and booking for an owner.',
    steps: [
      {
        role: 'vet',
        path: 'schedule',
        target: at('view-week-button'),
        title: 'Day or week',
        body: 'Switch between one day and the whole week.',
      },
      {
        role: 'vet',
        target: at('scope-clinic-button'),
        title: "Yours or everyone's",
        body: 'See only your own appointments or those of every vet in the clinic.',
      },
      {
        role: 'vet',
        target: at('new-appointment-button'),
        title: 'Book for an owner',
        body: 'A visit you book yourself is confirmed straight away, and the pet owner is told.',
      },
    ],
  },
  {
    id: 'patient',
    group: 'clinic',
    title: "A patient's record",
    summary: 'Records by category, the weight trend, files and what was invoiced.',
    steps: [
      {
        role: 'vet',
        kind: 'do',
        path: 'patients',
        tick: 'import.opened',
        title: 'Open a patient',
        body: 'Pick any patient from the list.',
        demoBody: 'Open Biscuit from the list.',
      },
      {
        role: 'vet',
        target: at('patient-header'),
        title: 'Who this is',
        body: 'Species, age, owner and anything that needs attention.',
      },
      {
        role: 'vet',
        target: at('add-record-button'),
        title: 'Add a record',
        body: 'A visit, vaccination, lab result or medication. Dictate or type the notes.',
      },
    ],
  },
  {
    id: 'settings',
    group: 'clinic',
    title: 'Clinic settings',
    summary: 'The team, prices, document templates and the theme.',
    steps: [
      {
        role: 'vet',
        path: 'settings',
        ...menu('nav-settings'),
        title: 'Settings',
        body: 'Everything about your account and the clinic is here.',
      },
      {
        role: 'vet',
        path: 'settings?tab=appearance',
        target: at('theme-section'),
        title: 'Appearance',
        body: 'Light, dark or the system theme, and an accent colour you like.',
      },
      {
        role: 'vet',
        path: 'settings?tab=ai',
        target: `${at('section-ai')} .head`,
        title: 'AI features',
        body: 'A clinic manager switches each AI feature on or off for the whole clinic.',
      },
    ],
  },
  {
    id: 'owner-pet',
    group: 'owner',
    demoOnly: true,
    title: "Your pet's records",
    summary: "What the clinic wrote, in your own pet's page.",
    steps: [
      {
        role: 'owner',
        kind: 'do',
        path: 'pets',
        title: 'Open a pet',
        body: 'Open Biscuit.',
      },
      {
        role: 'owner',
        target: at('pet-header'),
        title: 'Your pet',
        body: 'Breed, age and photo. You can change these yourself.',
      },
      {
        role: 'owner',
        target: at('tab-records'),
        title: 'Records',
        body: 'Every visit, vaccination and lab result. Explain turns a record into plain words.',
      },
      {
        role: 'owner',
        target: at('book-appointment-button'),
        title: 'Book from here',
        body: 'Book the next visit for this pet.',
      },
    ],
  },
  {
    id: 'owner-look',
    group: 'owner',
    demoOnly: true,
    title: 'Appearance and AI',
    summary: 'Dark mode, a colour theme and which AI features you want.',
    steps: [
      {
        role: 'owner',
        path: 'account?tab=appearance',
        target: at('theme-section'),
        title: 'Appearance',
        body: 'Light, dark or the system theme, and ten accent colours to pick from.',
      },
      {
        role: 'owner',
        path: 'account?tab=ai',
        target: `${at('section-ai')} .head`,
        title: 'AI features',
        body: 'Switch off any AI feature you do not want. It disappears from your portal.',
      },
    ],
  },
  {
    id: 'clinic',
    group: 'admin',
    demoOnly: true,
    title: 'Your clinic from the admin side',
    summary: 'The admin console shows the same clinic with its team and settings.',
    steps: [
      {
        role: 'admin',
        kind: 'do',
        path: 'clinics/{clinic}?tab=team',
        tick: 'admin.team',
        title: 'The team',
        body: 'Everyone who works at the clinic, and who manages it.',
      },
      {
        role: 'admin',
        kind: 'do',
        path: 'clinics/{clinic}?tab=settings',
        tick: 'admin.settings',
        title: 'Clinic settings',
        body: 'Change the address or opening hours and save.',
      },
    ],
  },
  {
    id: 'analytics',
    group: 'admin',
    demoOnly: true,
    title: 'Analytics for any dates',
    summary: 'Charts for your demo clinic, a date range you pick, and answers in plain words.',
    steps: [
      {
        role: 'admin',
        path: 'analytics',
        tick: 'admin.analytics.opened',
        target: at('analytics-range'),
        title: 'Pick the dates',
        body: 'The last 30 days, 90 days or 12 months, or any two dates. Every figure is compared with the same span before.',
      },
      {
        role: 'admin',
        kind: 'do',
        tick: 'admin.asked',
        title: 'Ask a question',
        body: 'Scroll down and ask something, such as which services earned the most.',
      },
    ],
  },
  {
    id: 'campaign',
    group: 'admin',
    demoOnly: true,
    title: 'Send a campaign',
    summary: "Draft a message for the clinic's pet owners, send it, then read it as the pet owner.",
    steps: [
      {
        role: 'admin',
        kind: 'do',
        path: 'campaigns/new',
        tick: 'admin.campaign.drafted',
        title: 'Draft it',
        body: 'Say in one line what the campaign is for and let AI draft it, or write it yourself.',
      },
      {
        role: 'admin',
        kind: 'do',
        path: 'campaigns',
        under: true,
        tick: 'admin.campaign.sent',
        title: 'Send it',
        body: "Open the draft and send it to your demo clinic's pet owners.",
      },
      {
        role: 'owner',
        kind: 'do',
        path: 'home',
        tick: 'admin.campaign.read',
        title: 'Read it as the pet owner',
        body: 'Open the bell at the top and select the message.',
      },
    ],
  },
  {
    id: 'knowledge',
    group: 'admin',
    demoOnly: true,
    title: 'What the assistant knows',
    summary: 'The articles the pet owner assistant answers from.',
    steps: [
      {
        role: 'admin',
        path: 'knowledge',
        target: at('articles-table'),
        title: 'Articles',
        body: "The assistant answers from these and from the pet's own records, and cites both.",
      },
    ],
  },
  {
    id: 'ai-notes',
    group: 'ai',
    demoOnly: true,
    title: 'Import records from a letter',
    summary: 'Turn a referral letter into records, then check them before saving.',
    steps: [
      {
        role: 'vet',
        kind: 'do',
        path: 'patients',
        tick: 'import.opened',
        title: 'Open Biscuit',
        body: 'Open Biscuit from the list.',
      },
      {
        role: 'vet',
        kind: 'do',
        tick: 'import.added',
        title: 'Import the sample letter',
        body: 'In the patient menu choose Import records, use the sample referral letter, check what was read and add it.',
      },
    ],
  },
  {
    id: 'ai-insights',
    group: 'ai',
    demoOnly: true,
    title: 'Weight changes and likely no-shows',
    summary: 'A weight change flagged on a chart and an appointment marked as a likely no-show.',
    steps: [
      {
        role: 'vet',
        path: 'today',
        tick: 'insights.noshow',
        target: at('risk-list'),
        title: 'Likely no-shows',
        body: 'Appointments where the owner may not come, with how likely that is.',
      },
      {
        role: 'vet',
        kind: 'do',
        path: 'patients',
        tick: 'insights.weight',
        title: 'A weight change',
        body: 'Open Biscuit and look at the weight chart. The change from the usual trend is marked.',
      },
    ],
  },
  {
    id: 'ai-assistant',
    group: 'ai',
    demoOnly: true,
    title: 'Ask the assistant',
    summary: "Answers come from the pet's records and clinic articles, with sources.",
    steps: [
      {
        role: 'owner',
        path: 'assistant',
        tick: 'assistant.opened',
        title: 'The assistant',
        body: 'It answers about your own pets only, and shows where each answer comes from.',
      },
      {
        role: 'owner',
        kind: 'do',
        tick: 'assistant.asked',
        title: 'Ask something',
        body: 'Ask about the last visit, then open the sources under the answer.',
      },
    ],
  },
  {
    id: 'ai-briefing',
    group: 'ai',
    demoOnly: true,
    title: 'The weekly briefing',
    summary: "AI sums up the clinic's week: bookings, revenue and what needs a look.",
    steps: [
      {
        role: 'admin',
        path: 'overview',
        tick: 'admin.briefing',
        title: 'The briefing',
        body: "Written from the clinic's own figures. Each point names the number it rests on.",
      },
    ],
  },
  {
    id: 'ai-control',
    group: 'ai',
    title: 'Switch AI features on and off',
    summary: 'Every AI feature has a small AI mark, an explanation and a switch.',
    steps: [
      {
        role: 'vet',
        path: 'settings?tab=ai',
        target: `${at('section-ai')} .head`,
        title: 'One switch per feature',
        body: 'Turn off what the clinic does not want. The feature and its AI mark disappear for every vet.',
      },
      {
        role: 'vet',
        target: at('ai-learn-more'),
        title: 'How it works',
        body: 'What each feature reads, what it writes, and that your data is not used to train AI.',
      },
    ],
  },
];

export function tutorialById(id: string): Tutorial | undefined {
  return TUTORIALS.find((tutorial) => tutorial.id === id);
}

function shown(step: GuideStep, viewer: Viewer): boolean {
  if (viewer.demo ? step.realOnly : step.demoOnly) return false;
  return viewer.manager || !step.managerOnly;
}

export function stepsOf(tutorial: Tutorial, viewer: Viewer): GuideStep[] {
  return tutorial.steps
    .filter((step) => shown(step, viewer))
    .map((step) => (viewer.demo && step.demoBody ? { ...step, body: step.demoBody } : step));
}

export function tutorialsFor(viewer: Viewer, role: DemoRole): Tutorial[] {
  return TUTORIALS.filter((tutorial) =>
    viewer.demo ? true : !tutorial.demoOnly && tutorial.steps.every((step) => step.role === role),
  );
}

export function stepTick(tutorial: Tutorial, index: number, step: GuideStep): string {
  return step.tick ?? `guide.${tutorial.id}.${String(index)}`;
}

export function stepHref(step: GuideStep, place: GuidePlace): string | null {
  const path = step.path;
  if (path === undefined) return null;
  if (path.startsWith('/')) return path;
  if (step.role === 'vet') return `${MOUNT.vet}/${path}`;
  if (step.role === 'owner') return `${ownerPath.login(place.clinicSlug)}/${path}`;
  const clinic = place.clinicId ? toShortId(place.clinicId) : null;
  if (path.includes('{clinic}'))
    return clinic ? `${MOUNT.admin}/${path.replace('{clinic}', clinic)}` : `${MOUNT.admin}/clinics`;
  return `${MOUNT.admin}/${path}`;
}

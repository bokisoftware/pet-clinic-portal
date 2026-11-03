export type TourPortal = 'owner' | 'vet' | 'admin';
export type TourStep = {
  target: string | null;
  title: string;
  body: string;
  inMenu?: boolean;
  demoOnly?: boolean;
  managerOnly?: boolean;
};

const nav = (id: string) => `[data-testid="${id}"]`;

export const TOURS: Record<TourPortal, TourStep[]> = {
  vet: [
    {
      target: null,
      title: 'Welcome to the clinic portal',
      body: 'You are Dr. Maya Lindqvist, the manager of this clinic. Here is where everything lives.',
    },
    {
      target: nav('nav-today'),
      inMenu: true,
      title: 'Today',
      body: 'Your visits, booking requests to confirm, appointments likely to be missed and invoices to issue.',
    },
    {
      target: nav('nav-patients'),
      inMenu: true,
      title: 'Patients',
      body: 'Records grouped by category, X-rays and files, weight trends, and records imported from a referral letter.',
    },
    {
      target: nav('nav-inbox'),
      inMenu: true,
      title: 'Inbox',
      body: 'Messages from pet owners. Draft a reply with AI from the pet’s records, then edit and send it.',
    },
    {
      target: nav('nav-billing'),
      inMenu: true,
      title: 'Billing',
      body: 'Invoices are drafted from completed visits by the billing service and issued a day later.',
    },
    {
      target: nav('nav-campaigns'),
      inMenu: true,
      managerOnly: true,
      title: 'Campaigns',
      body: 'Write to a group of pet owners by email and in the app, draft it with AI, and see who opened and clicked.',
    },
    {
      target: '[data-testid="notification-bell"]',
      title: 'Notifications',
      body: 'New requests, messages, weight changes and likely no-shows arrive here as they happen.',
    },
    {
      target: '[data-testid="demo-switch-button"]',
      demoOnly: true,
      title: 'Play the pet owner',
      body: 'Switch to Sam Rivera, who owns Biscuit and Miso, to see the clinic from the other side.',
    },
  ],
  owner: [
    {
      target: null,
      title: 'Welcome to the pet owner portal',
      body: 'You are Sam Rivera. Biscuit and Miso are registered at this clinic.',
    },
    {
      target: nav('nav-home'),
      inMenu: true,
      title: 'Home',
      body: 'Upcoming visits and the vaccinations that are due or overdue.',
    },
    {
      target: nav('nav-pets'),
      inMenu: true,
      title: 'Pets',
      body: 'Each pet’s records, weight trend, files and visit reports.',
    },
    {
      target: nav('nav-appointments'),
      inMenu: true,
      title: 'Appointments',
      body: 'Book a visit in a free slot; the clinic confirms it.',
    },
    {
      target: nav('nav-messages'),
      inMenu: true,
      title: 'Messages',
      body: 'Write to the clinic about a pet, with photos.',
    },
    {
      target: nav('nav-assistant'),
      inMenu: true,
      title: 'Assistant',
      body: 'Ask about your pet’s visits and care. Answers cite the records and articles they come from.',
    },
    {
      target: nav('nav-mail'),
      inMenu: true,
      title: 'Mail',
      body: 'Email from the clinic arrives here: confirmations, reminders, invoices and its news.',
    },
    {
      target: '[data-testid="demo-switch-button"]',
      demoOnly: true,
      title: 'Back to the clinic',
      body: 'Switch to the vet at any time.',
    },
  ],
  admin: [
    {
      target: null,
      title: 'Welcome to the admin console',
      body: 'The console sees every clinic on the platform.',
    },
    {
      target: nav('nav-overview'),
      inMenu: true,
      title: 'Overview',
      body: 'A weekly briefing written by the model from billing, insights and booking numbers.',
    },
    {
      target: nav('nav-clinics'),
      inMenu: true,
      title: 'Clinics',
      body: 'Every clinic with its team, revenue and insights.',
    },
    {
      target: nav('nav-knowledge'),
      inMenu: true,
      title: 'Knowledge',
      body: 'Articles the assistant answers from.',
    },
  ],
};

export function stepsFor(portal: TourPortal, demo: boolean, manager = false): TourStep[] {
  return TOURS[portal].filter((step) => (demo || !step.demoOnly) && (manager || !step.managerOnly));
}

const listeners = new Set<(portal: TourPortal) => void>();

export function onTourRequest(listener: (portal: TourPortal) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestTour(portal: TourPortal): void {
  for (const listener of listeners) listener(portal);
}

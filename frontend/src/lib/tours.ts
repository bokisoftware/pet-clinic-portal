import type { TourStep } from './tours.types';
import { type Portal } from '../api/generated';

const nav = (id: string) => `[data-testid="${id}"]`;

export const TOURS: Record<Portal, TourStep[]> = {
  vet: [
    {
      target: null,
      title: 'Welcome to the clinic portal',
      body: 'You are Dr. Mary Johnson, the manager of this clinic. Here is where everything lives.',
    },
    {
      target: nav('nav-today'),
      inMenu: true,
      title: 'Today',
      body: 'Your day: appointments, bookings to confirm, likely no\u2011shows and invoices to issue.',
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
      body: "Messages from pet owners. Draft a reply with AI from the pet's records, then edit and send it.",
    },
    {
      target: nav('nav-billing'),
      inMenu: true,
      title: 'Billing',
      body: 'Each completed visit gets a draft invoice, which is issued a day later. You can issue it sooner here.',
    },
    {
      target: nav('nav-campaigns'),
      inMenu: true,
      managerOnly: true,
      title: 'Campaigns',
      body: 'Send a message to a group of pet owners by email and in the app, and see who opened it. AI can write the first draft.',
    },
    {
      target: '[data-testid="notification-bell"]',
      title: 'Notifications',
      body: 'New requests, messages, weight changes and likely no‑shows arrive here as they happen.',
    },
    {
      target: '[data-testid="demo-switch-button"]',
      demoOnly: true,
      title: 'Play the pet owner',
      body: 'Switch to Susan Davis, who owns Biscuit and Miso, to see the clinic from the other side.',
    },
  ],
  owner: [
    {
      target: null,
      title: 'Welcome to the pet owner portal',
      body: 'You are Susan Davis. Biscuit and Miso are registered at this clinic.',
    },
    {
      target: nav('nav-home'),
      inMenu: true,
      title: 'Home',
      body: 'Upcoming appointments and the vaccinations that are due or overdue.',
    },
    {
      target: nav('nav-pets'),
      inMenu: true,
      title: 'Pets',
      body: "Each pet's records, weight trend, files and visit reports.",
    },
    {
      target: nav('nav-appointments'),
      inMenu: true,
      title: 'Appointments',
      body: 'Book an appointment in a free slot. The clinic confirms it.',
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
      target: '[data-testid="demo-switch-button"]',
      demoOnly: true,
      title: 'Switch roles',
      body: 'Go back to the vet or open the admin console at any time.',
    },
  ],
  admin: [
    {
      target: null,
      title: 'Admin console',
      body: 'You can see every clinic here.',
      demoBody:
        'You are the clinic manager, now as the admin. In the demo the console shows only your demo clinic.',
    },
    {
      target: nav('nav-overview'),
      inMenu: true,
      title: 'Overview',
      body: 'A weekly summary of bookings and revenue, written by AI.',
    },
    {
      target: nav('nav-clinics'),
      inMenu: true,
      title: 'Clinics',
      body: 'Every clinic with its team, revenue and insights.',
      demoBody: 'Your demo clinic with its team, patients, revenue and settings.',
    },
    {
      target: nav('nav-knowledge'),
      inMenu: true,
      title: 'Knowledge',
      body: 'Articles the assistant answers from.',
      demoBody:
        'Articles the assistant answers from. Every clinic shares them, so the demo can read them but not change them.',
    },
    {
      target: nav('nav-analytics'),
      inMenu: true,
      title: 'Analytics',
      body: 'Charts for one clinic or all of them. AI can point out what changed and answer questions.',
      demoBody: 'Charts for your demo clinic. AI can point out what changed and answer questions.',
    },
    {
      target: nav('nav-campaigns'),
      inMenu: true,
      title: 'Campaigns',
      body: 'Send a message to the pet owners of any clinic by email and in the app, and see who opened it.',
      demoBody:
        "Send a message to your demo clinic's pet owners by email and in the app, and see who opened it. AI can write the first draft.",
    },
    {
      target: nav('nav-administrators'),
      inMenu: true,
      title: 'Administrators',
      body: 'See who has access and invite new admins.',
      demoBody: 'See who has access. In the demo, that is only you.',
    },
    {
      target: '[data-testid="start-tour-button"]',
      inMenu: true,
      realOnly: true,
      title: 'Start the tour again',
      body: 'Use this button to start the tour from the beginning.',
    },
    {
      target: '[data-testid="demo-switch-button"]',
      demoOnly: true,
      title: 'Switch roles',
      body: 'Go back to the vet or the pet owner at any time.',
    },
  ],
};

export function stepsFor(portal: Portal, demo: boolean, manager = false): TourStep[] {
  return TOURS[portal]
    .filter((step) => (demo ? !step.realOnly : !step.demoOnly) && (manager || !step.managerOnly))
    .map((step) => (demo && step.demoBody ? { ...step, body: step.demoBody } : step));
}

const listeners = new Set<(portal: Portal) => void>();

export function onTourRequest(listener: (portal: Portal) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestTour(portal: Portal): void {
  for (const listener of listeners) listener(portal);
}

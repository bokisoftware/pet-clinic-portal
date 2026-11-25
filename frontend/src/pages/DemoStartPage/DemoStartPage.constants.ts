import type { Step } from './DemoStartPage.types';

export const STEPS: Step[] = [
  {
    title: 'You start as the vet',
    body: 'You are Dr. Mary Johnson, who runs the clinic. A short tour shows where everything is.',
  },
  {
    title: 'Switch to the pet owner',
    body: 'Susan Davis owns Biscuit and Miso. One click in the top bar, and you book visits, pay invoices and message the clinic as Susan.',
  },
  {
    title: 'Open the admin console',
    body: 'The same switch opens the admin console for your demo clinic: its team, analytics, campaigns and settings.',
  },
  {
    title: 'Follow a scenario',
    body: 'Help in the top bar lists five things to try, from a visit to a paid invoice. Each one ticks itself off as you go.',
  },
  {
    title: 'Try the AI',
    body: 'Visit notes, records import, the owner assistant, inbox triage and more. Each visit has a set number of AI requests.',
  },
];

import type { Section } from './HowDemoWorksPage.types';

export const SECTIONS: Section[] = [
  {
    title: 'Your own temporary test clinic',
    body: 'You get a practice clinic with two vets, five pet owners and a year of visits, records and invoices. Nobody else sees what you change. Start as Dr. Mary Johnson, the vet. From the bar at the top, switch to Susan Davis, who owns Biscuit and Miso, or to the admin console for your clinic, and back again.',
  },
  {
    title: 'Help on the way',
    body: 'Help in the top bar has a short tour of each screen and guided scenarios that tick themselves off as you go.',
  },
  {
    title: 'How long it lasts',
    body: 'The clinic is yours until two hours after your last click. Every clinic resets at 03:00 UTC.',
  },
  {
    title: 'AI features',
    body: 'Each visitor has a number of AI requests. When they run out, AI features answer with canned text instead.',
    link: { to: '/demo/ai', label: 'See every AI feature and where to find it' },
  },
  {
    title: 'Data',
    body: "Everything is fictional. Don't enter real personal or medical information. Payments are simulated and no email is sent.",
  },
];

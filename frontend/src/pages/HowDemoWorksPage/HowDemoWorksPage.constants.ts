import type { Section } from './HowDemoWorksPage.types';

export const SECTIONS: Section[] = [
  {
    title: 'The clinic',
    body: 'Two vets, five pet owners and a year of visits, records and invoices. You start as the vet and switch to the pet owner or the admin from the top bar. Nobody else sees what you change.',
  },
  {
    title: 'Time',
    body: 'The clinic closes after ten minutes without a click and resets. Every clinic is rebuilt at 03:00 UTC.',
  },
  {
    title: 'One browser',
    body: 'Another browser or device gets a different clinic.',
  },
  {
    title: 'AI',
    body: 'Each visitor has a number of AI requests. After that, AI features answer with canned text.',
    link: { to: '/demo/ai', label: 'AI features' },
  },
  {
    title: 'Data',
    body: 'Everything is fictional. Payments run in test mode and no email is sent.',
  },
];

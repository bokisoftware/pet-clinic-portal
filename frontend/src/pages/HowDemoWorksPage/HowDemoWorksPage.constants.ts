import type { Section } from './HowDemoWorksPage.types';

export const SECTIONS: Section[] = [
  {
    title: 'Your own temporary test clinic',
    body: 'You get a practice clinic with two vets, five pet owners and a year of visits, records and invoices. Nobody else sees what you change. Start as Dr. Mary Johnson, the vet. From the bar at the top, switch to Susan Davis, who owns Biscuit and Miso, or to the admin console for your clinic, and back again.',
  },
  {
    title: 'The guide',
    body: 'Guide in the top bar lists walkthroughs. Each one takes you to the right page in the right role, points at what matters and ticks its steps off as you go.',
  },
  {
    title: 'One browser',
    body: 'Play every role in the browser where you opened the demo. Opening it again in another browser or on another device gives you a different clinic, and the two never see each other.',
  },
  {
    title: 'How long it lasts',
    body: 'The clinic closes after ten minutes without a click and is wiped back to its starting data, so the next visitor never sees what you did. Every clinic is also rebuilt at 03:00 UTC.',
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

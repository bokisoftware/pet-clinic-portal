import type { Section } from './HowDemoWorksPage.types';

export const SECTIONS: Section[] = [
  {
    title: 'Your own clinic',
    body: 'Starting the demo gives you a practice clinic of your own: two vets, 120 patients and their history of visits, records and invoices. You start as the vet. The bar at the top lets you become a pet owner or the admin of the same clinic. Nobody else sees your clinic, and you do not see theirs.',
  },
  {
    title: 'It resets',
    body: 'If you do not click anything for ten minutes, the demo ends and the clinic goes back to how it started. Start again and you get a fresh one.',
  },
  {
    title: 'One browser at a time',
    body: 'The clinic belongs to the browser you started in. Opening the demo on your phone or in another browser gives you a different clinic, so your changes will not be there.',
  },
  {
    title: 'AI',
    body: 'The AI features work for real, but each visit includes a limited number of AI answers. The bar at the top shows how many are left. When they run out, a feature shows a prepared example answer and says so.',
    link: { to: '/demo/ai', label: 'What the AI does' },
  },
  {
    title: 'Nothing is real',
    body: 'Every person, pet and clinic is made up. Paying an invoice charges no card. Emails the clinic sends are not delivered to anyone: they go to a test inbox you can open from the Guide.',
  },
  {
    title: 'Switched off in the demo',
    body: 'You cannot upload files, change passwords or create and close clinics.',
  },
];

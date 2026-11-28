import adminOverview from '../../assets/landing/admin-overview.png';
import clinicToday from '../../assets/landing/clinic-today.png';
import ownerHome from '../../assets/landing/owner-home.png';
import type { Feature } from './LandingPage.types';

export const FEATURES: Feature[] = [
  {
    id: 'clinic',
    title: 'For the clinic',
    text: 'The day’s schedule, requests to confirm, patient files, visit notes, messages and invoices.',
    image: clinicToday,
    alt: 'The clinic’s Today page with the schedule and booking requests',
  },
  {
    id: 'owner',
    title: 'For pet owners',
    text: 'Book and move visits, read records in plain words, message the clinic and pay invoices from a phone.',
    image: ownerHome,
    alt: 'The pet owner’s home page on a phone',
    phone: true,
  },
  {
    id: 'admin',
    title: 'For whoever runs it',
    text: 'Every clinic in one overview, with appointments, no-shows and revenue for any period.',
    image: adminOverview,
    alt: 'The admin overview with figures and appointments per week',
  },
];

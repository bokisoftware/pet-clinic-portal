import type { Appointment } from '../../../../../api/generated/portal';

export type Medication = { name: string; dosage: string; durationDays: string };

export type Draft = { diagnosis: string; medications: Medication[]; followUpAt: string };

export type Props = { appointment: Appointment };

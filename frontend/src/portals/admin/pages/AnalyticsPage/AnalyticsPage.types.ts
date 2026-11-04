import type { ClinicDataAnswer } from '../../../../api/generated/portal';

export type AnalyticsEntry = { id: number; question: string; scope: string; answer: ClinicDataAnswer | null };

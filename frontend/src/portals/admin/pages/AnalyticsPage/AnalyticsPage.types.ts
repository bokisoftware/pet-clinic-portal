import type { ClinicDataAnswer, AnalyticsPeriod } from '../../../../api/generated';

export type AnalyticsEntry = { id: number; question: string; scope: string; answer: ClinicDataAnswer | null };

export type ChangeTone = 'good' | 'bad' | 'flat';

export type PeriodOption = { value: AnalyticsPeriod; label: string };

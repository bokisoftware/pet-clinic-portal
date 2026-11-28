import type { AnalyticsPeriod } from '../../../api/generated';

export type PeriodOption = { value: AnalyticsPeriod; label: string };

export type PeriodDates = { from: string; to: string };

export type Props = { defaultPeriod?: AnalyticsPeriod; testId?: string; endDaysAgo?: number };

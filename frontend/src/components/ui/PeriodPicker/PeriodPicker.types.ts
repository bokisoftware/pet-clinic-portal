import type { AnalyticsPeriod } from '../../../api/generated';

export type PeriodOption = { value: AnalyticsPeriod; label: string };

export type PeriodDates = { from: string; to: string };

export type QuickRange = { key: string; label: string; period?: Exclude<AnalyticsPeriod, 'custom'> };

export type Props = { defaultPeriod?: AnalyticsPeriod; testId?: string; endDaysAgo?: number };

export type PanelProps = {
  dates: PeriodDates;
  active: string | null;
  maxDay: string;
  testId: string;
  onQuick: (range: QuickRange) => void;
  onApply: (dates: PeriodDates) => void;
  onClose: () => void;
};

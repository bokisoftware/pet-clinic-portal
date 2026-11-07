import type { AnalyticsDashboard } from '../../../../../api/generated';
import { hourLabel, percent } from '../AnalyticsPage.helpers';
import type { BusiestHour, HourColumn, RankedItem } from './DashboardView.types';

export function newPatientsEmpty(buckets: number, total: number): string | null {
  if (buckets === 0) return 'No full month in this period.';
  if (total === 0) return 'No new patients in this period.';
  return null;
}

export function noShowAside(kpis: AnalyticsDashboard['kpis']): string {
  const rate = kpis.find((kpi) => kpi.id === 'no_show_rate')?.value;
  return rate === null || rate === undefined ? 'Per week' : `Per week, ${percent(rate)} overall`;
}

export function reasonItems(reasons: AnalyticsDashboard['visitReasons']): RankedItem[] {
  const items = reasons.items.map((item) => ({
    key: item.reason,
    label: item.reason,
    count: item.count,
    share: item.share,
  }));
  if (reasons.other === 0) return items;
  return [
    ...items,
    { key: 'other', label: 'Other reasons', count: reasons.other, share: reasons.other / reasons.total },
  ];
}

export function hourColumns(byHour: BusiestHour[]): HourColumn[] {
  if (byHour.length === 0) return [];
  const hours = byHour.map((slot) => slot.hour);
  const first = Math.min(...hours);
  return Array.from({ length: Math.max(...hours) - first + 1 }, (_, index) => ({
    key: first + index,
    label: hourLabel(first + index),
  }));
}

export function busiestTimesAside(byHour: BusiestHour[]): string {
  const busiest = byHour.reduce<BusiestHour | null>(
    (top, slot) => (top === null || slot.count > top.count ? slot : top),
    null,
  );
  const base = 'Visits by weekday and hour, clinic time';
  return busiest ? `${base}; busiest at ${hourLabel(busiest.hour)}:00` : base;
}

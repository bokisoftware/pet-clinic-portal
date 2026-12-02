import './PeriodPicker.css';
import { useState } from 'react';
import CalendarIcon from '@mui/icons-material/CalendarTodayOutlined';
import Button from '@mui/material/Button';
import Popover from '@mui/material/Popover';
import { useSearchParams } from 'react-router';
import { isoDaysAgo, parsePeriod, periodDates, quickDates, rangeText } from './PeriodPicker.helpers';
import { PeriodPanel } from './PeriodPanel';
import type { AnalyticsPeriod } from '../../../api/generated';

export const PERIODS: PeriodOption[] = [
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom' },
];

export const QUICK_RANGES: QuickRange[] = [
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days', period: '30d' },
  { key: '90d', label: 'Last 90 days', period: '90d' },
  { key: 'this-month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
  { key: '12m', label: 'Last 12 months', period: '12m' },
  { key: 'this-year', label: 'This year' },
];

export const PERIOD_DAYS: Record<Exclude<AnalyticsPeriod, 'custom'>, number> = {
  '30d': 30,
  '90d': 90,
  '12m': 365,
};

export const DEFAULT_PERIOD: AnalyticsPeriod = '30d';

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

export function PeriodPicker({
  defaultPeriod = DEFAULT_PERIOD,
  testId = 'analytics',
  endDaysAgo = 1,
}: Props) {
  const [params, setParams] = useSearchParams();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const period = parsePeriod(params.get('period'), defaultPeriod);
  const dates = periodDates(params, defaultPeriod, endDaysAgo);
  const maxDay = isoDaysAgo(endDaysAgo);
  const quick = params.get('range');
  const active = period === 'custom' ? quick : period;
  const label = QUICK_RANGES.find((range) => range.key === active)?.label ?? rangeText(dates);

  function write(change: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params);
    for (const key of ['period', 'from', 'to', 'range']) next.delete(key);
    change(next);
    setParams(next, { replace: true });
    setAnchor(null);
  }

  function chooseQuick(range: QuickRange) {
    const fixed = quickDates(range.key, maxDay);
    write((next) => {
      if (range.period && range.period !== defaultPeriod) next.set('period', range.period);
      if (fixed) custom(next, fixed, range.key);
    });
  }

  function custom(next: URLSearchParams, chosen: PeriodDates, range?: string) {
    next.set('period', 'custom');
    next.set('from', chosen.from);
    next.set('to', chosen.to);
    if (range) next.set('range', range);
  }

  return (
    <>
      <Button
        className="period-picker"
        variant="outlined"
        startIcon={<CalendarIcon />}
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="dialog"
        data-testid={`${testId}-range`}
      >
        {label}
      </Button>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <PeriodPanel
          dates={dates}
          active={active}
          maxDay={maxDay}
          testId={testId}
          onQuick={chooseQuick}
          onApply={(chosen) => write((next) => custom(next, chosen))}
          onClose={() => setAnchor(null)}
        />
      </Popover>
    </>
  );
}

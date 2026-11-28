import './PeriodToggle.css';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { useSearchParams } from 'react-router';
import { DateRangeFilter } from '../DateRangeFilter';
import type { DateRange } from '../DateRangeFilter/DateRangeFilter.types';
import { CUSTOM_DEFAULT_DAYS, DEFAULT_PERIOD, PERIODS } from './PeriodToggle.constants';
import { isoDaysAgo, parsePeriod } from './PeriodToggle.helpers';
import type { Props } from './PeriodToggle.types';

export function PeriodToggle({
  defaultPeriod = DEFAULT_PERIOD,
  testId = 'analytics',
  endDaysAgo = 1,
}: Props) {
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params.get('period'), defaultPeriod);

  function choose(value: string | null) {
    if (value === null) return;
    const next = new URLSearchParams(params);
    if (value === defaultPeriod) next.delete('period');
    else next.set('period', value);
    if (value === 'custom') {
      if (!next.get('from')) next.set('from', isoDaysAgo(CUSTOM_DEFAULT_DAYS));
      if (!next.get('to')) next.set('to', isoDaysAgo(endDaysAgo));
    } else {
      next.delete('from');
      next.delete('to');
    }
    setParams(next, { replace: true });
  }

  function setRange(range: DateRange) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(range))
      if (value === null) next.delete(key);
      else next.set(key, value);
    setParams(next, { replace: true });
  }

  return (
    <div className="period-toggle" data-testid={`${testId}-range`}>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={period}
        onChange={(_, value: string | null) => choose(value)}
        aria-label="Period"
        data-testid={`${testId}-period`}
      >
        {PERIODS.map((option) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            data-testid={`${testId}-period-${option.value}`}
          >
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {period === 'custom' && (
        <DateRangeFilter
          from={params.get('from')}
          to={params.get('to')}
          max={isoDaysAgo(endDaysAgo)}
          onChange={setRange}
          testId={`${testId}-dates`}
        />
      )}
    </div>
  );
}

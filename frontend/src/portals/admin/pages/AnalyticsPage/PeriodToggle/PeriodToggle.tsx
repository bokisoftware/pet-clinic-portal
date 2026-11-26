import './PeriodToggle.css';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { useSearchParams } from 'react-router';
import { DateRangeFilter } from '../../../../../components/ui/DateRangeFilter';
import type { DateRange } from '../../../../../components/ui/DateRangeFilter/DateRangeFilter.types';
import { CUSTOM_DEFAULT_DAYS, DEFAULT_PERIOD, PERIODS } from '../AnalyticsPage.constants';
import { isoDaysAgo, parsePeriod } from '../AnalyticsPage.helpers';

export function PeriodToggle() {
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params.get('period'));

  function choose(value: string | null) {
    if (value === null) return;
    const next = new URLSearchParams(params);
    if (value === DEFAULT_PERIOD) next.delete('period');
    else next.set('period', value);
    if (value === 'custom') {
      if (!next.get('from')) next.set('from', isoDaysAgo(CUSTOM_DEFAULT_DAYS));
      if (!next.get('to')) next.set('to', isoDaysAgo(1));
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
    <div className="period-toggle" data-testid="analytics-range">
      <ToggleButtonGroup
        exclusive
        size="small"
        value={period}
        onChange={(_, value: string | null) => choose(value)}
        aria-label="Period"
        data-testid="analytics-period"
      >
        {PERIODS.map((option) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            data-testid={`analytics-period-${option.value}`}
          >
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {period === 'custom' && (
        <DateRangeFilter
          from={params.get('from')}
          to={params.get('to')}
          max={isoDaysAgo(1)}
          onChange={setRange}
          testId="analytics-dates"
        />
      )}
    </div>
  );
}

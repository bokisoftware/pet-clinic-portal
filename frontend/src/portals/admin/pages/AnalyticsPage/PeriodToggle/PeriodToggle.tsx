import './PeriodToggle.css';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { useSearchParams } from 'react-router';
import { DEFAULT_PERIOD, PERIODS } from '../AnalyticsPage.constants';
import { parsePeriod } from '../AnalyticsPage.helpers';

export function PeriodToggle() {
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params.get('period'));

  function choose(value: string | null) {
    if (value === null) return;
    const next = new URLSearchParams(params);
    if (value === DEFAULT_PERIOD) next.delete('period');
    else next.set('period', value);
    setParams(next, { replace: true });
  }

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      className="period-toggle"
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
  );
}

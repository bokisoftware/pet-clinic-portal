import './DateRangeFilter.css';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { toDay, toIso } from './DateRangeFilter.helpers';
import type { Props } from './DateRangeFilter.types';

export function DateRangeFilter({ from, to, max, onChange, testId }: Props) {
  const start = toDay(from);
  const end = toDay(to);
  const latest = toDay(max);
  const fromLimit = end ?? latest;
  return (
    <div className="date-range-filter" role="group" aria-label="Dates" data-testid={testId}>
      <DatePicker
        label="From"
        value={start}
        {...(fromLimit ? { maxDate: fromLimit } : {})}
        onAccept={(value) => onChange({ from: toIso(value), to })}
        slotProps={{ textField: { size: 'small', className: 'field' }, field: { clearable: false } }}
      />
      <DatePicker
        label="To"
        value={end}
        {...(start ? { minDate: start } : {})}
        {...(latest ? { maxDate: latest } : {})}
        onAccept={(value) => onChange({ from, to: toIso(value) })}
        slotProps={{ textField: { size: 'small', className: 'field' }, field: { clearable: false } }}
      />
    </div>
  );
}

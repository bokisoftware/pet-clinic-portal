import './ScheduleNavigation.css';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { toDay, toIso } from '../../../../../components/ui/DateRangeFilter/DateRangeFilter.helpers';
import { rangeLabel, shiftDays } from '../SchedulePage.helpers';
import type { Props } from './ScheduleNavigation.types';

export function ScheduleNavigation({ view, date, days, today, onChange }: Props) {
  const step = view === 'day' ? 1 : 7;
  return (
    <Stack direction="row" className="schedule-navigation">
      <Button
        variant="outlined"
        size="small"
        onClick={() => onChange({ date: null })}
        disabled={days.includes(today)}
        data-testid="today-button"
      >
        Today
      </Button>
      <IconButton
        aria-label="Previous"
        onClick={() => onChange({ date: shiftDays(date, -step) })}
        data-testid="prev-button"
      >
        <ChevronLeftIcon />
      </IconButton>
      <IconButton
        aria-label="Next"
        onClick={() => onChange({ date: shiftDays(date, step) })}
        data-testid="next-button"
      >
        <ChevronRightIcon />
      </IconButton>
      <Typography variant="h6" component="p" className="range" data-testid="schedule-range">
        {rangeLabel(view, days)}
      </Typography>
      <DatePicker
        value={toDay(date)}
        onAccept={(value) => {
          const picked = toIso(value);
          if (picked) onChange({ date: picked });
        }}
        slotProps={{
          textField: {
            size: 'small',
            hiddenLabel: true,
            className: 'date-field',
            'aria-label': 'Go to date',
          },
          field: { clearable: false },
        }}
      />
    </Stack>
  );
}

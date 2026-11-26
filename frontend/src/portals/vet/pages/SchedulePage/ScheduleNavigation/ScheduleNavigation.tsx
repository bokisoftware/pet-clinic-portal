import './ScheduleNavigation.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import CalendarIcon from '@mui/icons-material/CalendarMonthOutlined';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { toDay, toIso } from '../../../../../components/ui/DateRangeFilter/DateRangeFilter.helpers';
import { rangeLabel, shiftDays } from '../SchedulePage.helpers';
import type { Props } from './ScheduleNavigation.types';

export function ScheduleNavigation({ view, date, days, today, onChange }: Props) {
  const step = view === 'day' ? 1 : 7;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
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
      <IconButton
        aria-label="Go to date"
        aria-haspopup="dialog"
        onClick={(event) => setAnchor(event.currentTarget)}
        data-testid="date-input"
      >
        <CalendarIcon />
      </IconButton>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <DateCalendar
          value={toDay(date)}
          onChange={(value) => {
            const picked = toIso(value);
            setAnchor(null);
            if (picked) onChange({ date: picked });
          }}
        />
      </Popover>
    </Stack>
  );
}

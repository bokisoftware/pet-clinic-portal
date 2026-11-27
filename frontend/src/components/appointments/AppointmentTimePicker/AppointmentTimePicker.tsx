import { PickerField } from '../../../components/ui/PickerField';
import './AppointmentTimePicker.css';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { addDaysIso, todayIso } from '../../../lib/format';
import { useQuery } from '@tanstack/react-query';
import { getMetaOptions } from '../../../api/generated/@tanstack/react-query.gen';
import { ErrorState } from '../../ui/ErrorState';

import { SlotPicker } from './SlotPicker';
import { useFreeTimes } from './AppointmentTimePicker.hooks';
import type { Props } from './AppointmentTimePicker.types';

export function AppointmentTimePicker({
  clinicSlug,
  vetUserId,
  date,
  durationMinutes,
  startsAt,
  timeZone,
  onDate,
  onDuration,
  onSlot,
  anyOf,
  hideLength = false,
}: Props) {
  const times = useFreeTimes({ clinicSlug, vetUserId, anyOf, date, durationMinutes, onDate });
  const { chooseDate } = times;
  const meta = useQuery({ ...getMetaOptions(), staleTime: Infinity });
  const today = todayIso(timeZone);

  return (
    <Stack className="appointment-time-picker">
      <Stack direction="row" className="controls">
        <Stack direction="row" className="day">
          <IconButton
            aria-label="Previous day"
            disabled={!date || date <= today}
            onClick={() => chooseDate(addDaysIso(date, -1))}
            data-testid="previous-day-button"
          >
            <ChevronLeftIcon />
          </IconButton>
          <PickerField
            kind="date"
            label="Date"
            value={date}
            onChange={(next) => next && chooseDate(next)}
            min={today}
            testId="date-input"
          />
          <IconButton
            aria-label="Next day"
            disabled={!date}
            onClick={() => chooseDate(addDaysIso(date, 1))}
            data-testid="next-day-button"
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>
        {!hideLength && (
          <TextField
            select
            className="length"
            label="Length"
            value={durationMinutes}
            onChange={(event) => onDuration(Number(event.target.value))}
            slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'duration-select' } }}
          >
            {(meta.data?.appointmentDurations ?? []).map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} min
              </option>
            ))}
          </TextField>
        )}
      </Stack>
      {date &&
        (times.failed ? (
          <ErrorState message="Free times could not be loaded." onRetry={times.retry} />
        ) : (
          <SlotPicker
            slots={times.slots}
            isPending={times.pending}
            value={startsAt}
            timeZone={timeZone}
            onChange={(next) => onSlot(next, times.vetFor(next))}
          />
        ))}
    </Stack>
  );
}

import './AppointmentTimePicker.css';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { addDaysIso, todayIso } from '../../lib/format';
import { useQuery } from '@tanstack/react-query';
import { getAvailabilityOptions, getMetaOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { ErrorState } from '../ErrorState';

import { SlotPicker } from '../SlotPicker';

type Props = {
  clinicSlug: string;
  vetUserId: string | undefined;
  date: string;
  durationMinutes: number;
  startsAt: string | undefined;
  timeZone: string | undefined;
  onDate: (date: string) => void;
  onDuration: (minutes: number) => void;
  onSlot: (startsAt: string) => void;
};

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
}: Props) {
  const availability = useQuery({
    ...getAvailabilityOptions({
      path: { slug: clinicSlug },
      query: { vetUserId: vetUserId ?? '', date, durationMinutes },
    }),
    enabled: Boolean(vetUserId && date) && durationMinutes > 0,
  });
  const meta = useQuery({ ...getMetaOptions(), staleTime: Infinity });
  const today = todayIso();

  return (
    <Stack className="appointment-time-picker">
      <Stack direction="row" className="controls">
        <Stack direction="row" className="day">
          <IconButton
            aria-label="Previous day"
            disabled={!date || date <= today}
            onClick={() => onDate(addDaysIso(date, -1))}
            data-testid="previous-day-button"
          >
            <ChevronLeftIcon />
          </IconButton>
          <TextField
            className="date"
            type="date"
            label="Date"
            value={date}
            onChange={(event) => onDate(event.target.value)}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { 'data-testid': 'date-input', min: today },
            }}
          />
          <IconButton
            aria-label="Next day"
            disabled={!date}
            onClick={() => onDate(addDaysIso(date, 1))}
            data-testid="next-day-button"
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>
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
      </Stack>
      {date &&
        (availability.isError ? (
          <ErrorState message="Free times could not be loaded." onRetry={() => void availability.refetch()} />
        ) : (
          <SlotPicker
            slots={availability.data?.slots}
            isPending={availability.isPending}
            value={startsAt}
            timeZone={timeZone}
            onChange={onSlot}
          />
        ))}
    </Stack>
  );
}

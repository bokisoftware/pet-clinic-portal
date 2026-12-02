import './SlotPicker.css';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { formatTime } from '../../../../utils/format';
import { EmptyState } from '../../../ui/EmptyState';
import type { Slot } from '../../../../api/generated';

export type Props = {
  slots: Slot[] | undefined;
  isPending: boolean;
  value: string | undefined;
  timeZone?: string | undefined;
  onChange: (startsAt: string) => void;
};

export function SlotPicker({ slots, isPending, value, timeZone, onChange }: Props) {
  if (isPending) {
    return (
      <Box className="slot-picker" data-testid="slot-picker">
        <Box className="grid">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={36} />
          ))}
        </Box>
      </Box>
    );
  }
  if (!slots || slots.length === 0) {
    return (
      <Box className="slot-picker" data-testid="slot-picker">
        <EmptyState message="No free times on this day" testId="slot-picker-empty" />
      </Box>
    );
  }
  return (
    <Stack className="slot-picker" role="radiogroup" aria-label="Time" data-testid="slot-picker">
      <Box className="grid">
        {slots.map((slot) => (
          <Button
            key={slot.startsAt}
            className="slot"
            size="small"
            variant={slot.startsAt === value ? 'contained' : 'outlined'}
            role="radio"
            aria-checked={slot.startsAt === value}
            onClick={() => onChange(slot.startsAt)}
            data-testid="slot-item"
            data-starts-at={slot.startsAt}
          >
            {formatTime(slot.startsAt, timeZone)}
          </Button>
        ))}
      </Box>
    </Stack>
  );
}

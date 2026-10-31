import './SlotPicker.css'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { formatTime } from '../../../../../api/format'
import type { Slot } from '../../../../../api/types'
import { EmptyState } from '../../../../../components/EmptyState'
import { hourIn } from '../../../lib/dates'

type Props = {
  slots: Slot[] | undefined
  isPending: boolean
  value: string | undefined
  timeZone?: string | undefined
  onChange: (startsAt: string) => void
}

const PARTS = [
  { label: 'Morning', from: 0, to: 12 },
  { label: 'Afternoon', from: 12, to: 17 },
  { label: 'Evening', from: 17, to: 24 },
]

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
    )
  }
  if (!slots || slots.length === 0) {
    return (
      <Box className="slot-picker" data-testid="slot-picker">
        <EmptyState message="No free times on this day" testId="slot-picker-empty" />
      </Box>
    )
  }
  const groups = PARTS.map((part) => ({
    label: part.label,
    slots: slots.filter((slot) => {
      const hour = hourIn(slot.startsAt, timeZone)
      return hour >= part.from && hour < part.to
    }),
  })).filter((group) => group.slots.length > 0)

  return (
    <Stack className="slot-picker" role="radiogroup" aria-label="Time" data-testid="slot-picker">
      {groups.map((group) => (
        <Stack key={group.label} className="group">
          <Typography variant="body2" className="label">
            {group.label}
          </Typography>
          <Box className="grid">
            {group.slots.map((slot) => (
              <Button
                key={slot.startsAt}
                className="slot"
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
      ))}
    </Stack>
  )
}

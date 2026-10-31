import './SlotPicker.css'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { formatTime } from '../../../../../api/format'
import type { Slot } from '../../../../../api/types'

type Props = {
  slots: Slot[] | undefined
  isPending: boolean
  value: string | undefined
  timeZone?: string | undefined
  onChange: (startsAt: string) => void
}

export function SlotPicker({ slots, isPending, value, timeZone, onChange }: Props) {
  return (
    <div className="slot-picker" role="radiogroup" aria-label="Time" data-testid="slot-picker">
      {isPending && (
        <Typography className="hint" variant="body2">
          Finding free times
        </Typography>
      )}
      {slots && slots.length === 0 && (
        <Typography className="hint" variant="body2" data-testid="slot-picker-empty">
          No free times
        </Typography>
      )}
      {slots && slots.length > 0 && (
        <div className="grid">
          {slots.map((slot) => (
            <Button
              key={slot.startsAt}
              className="slot"
              variant={slot.startsAt === value ? 'contained' : 'outlined'}
              size="small"
              role="radio"
              aria-checked={slot.startsAt === value}
              onClick={() => onChange(slot.startsAt)}
              data-testid="slot-item"
              data-starts-at={slot.startsAt}
            >
              {formatTime(slot.startsAt, timeZone)}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

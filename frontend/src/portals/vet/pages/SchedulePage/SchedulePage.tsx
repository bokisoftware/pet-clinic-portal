import './SchedulePage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import TextField from '@mui/material/TextField'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { todayIso } from '../../../../api/format'
import { useAppointments } from '../../../../api/hooks/useAppointments'
import type { Appointment } from '../../../../api/types'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { DayView } from './DayView'

type View = 'day' | 'week'
type Scope = 'mine' | 'clinic'

/** Local `YYYY-MM-DD` of a Date. */
export function localDateIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function shiftDays(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return localDateIso(d)
}

/** Monday of the week containing the date. */
function weekStart(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00`)
  const offset = (d.getDay() + 6) % 7
  return shiftDays(dateIso, -offset)
}

/** The [from, to) window of the view in the browser's zone, as ISO instants. */
export function windowFor(view: View, dateIso: string): { from: string; to: string; days: string[] } {
  const start = view === 'day' ? dateIso : weekStart(dateIso)
  const count = view === 'day' ? 1 : 7
  const days = Array.from({ length: count }, (_, i) => shiftDays(start, i))
  return {
    from: new Date(`${start}T00:00:00`).toISOString(),
    to: new Date(`${shiftDays(start, count)}T00:00:00`).toISOString(),
    days,
  }
}

/** Human label of the visible window: the day, or the week's first and last day. */
export function rangeLabel(view: View, days: string[]): string {
  const first = days[0]
  const last = days[days.length - 1]
  if (first === undefined || last === undefined) return ''
  const at = (iso: string) => new Date(`${iso}T12:00:00`)
  if (view === 'day')
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(at(first))
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).formatRange(
    at(first),
    at(last),
  )
}

export function SchedulePage() {
  const [view, setView] = useState<View>('day')
  const [scope, setScope] = useState<Scope>('mine')
  const [date, setDate] = useState(todayIso())
  const window = windowFor(view, date)
  const appointments = useAppointments({ mine: scope === 'mine', from: window.from, to: window.to })

  const byDay = new Map<string, Appointment[]>(window.days.map((d) => [d, []]))
  for (const a of appointments.data ?? []) {
    const key = localDateIso(new Date(a.startsAt))
    byDay.get(key)?.push(a)
  }

  const today = todayIso()
  const total = appointments.data?.length ?? 0

  return (
    <section className="schedule-page" data-testid="schedule-page">
      <div className="toolbar">
        <div className="title-block">
          <Typography variant="h4" component="h2">
            Schedule
          </Typography>
          <Typography className="range" variant="subtitle1" component="p" data-testid="schedule-range">
            {rangeLabel(view, window.days)}
            {appointments.isSuccess && (
              <span className="count" data-testid="schedule-count">
                {' · '}
                {total} {total === 1 ? 'appointment' : 'appointments'}
              </span>
            )}
          </Typography>
        </div>
        <div className="controls">
          <ToggleButtonGroup
            size="small"
            exclusive
            value={scope}
            onChange={(_, v: Scope | null) => v && setScope(v)}
            aria-label="Scope"
          >
            <ToggleButton value="mine" data-testid="scope-mine-button">
              Mine
            </ToggleButton>
            <ToggleButton value="clinic" data-testid="scope-clinic-button">
              Clinic
            </ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={view}
            onChange={(_, v: View | null) => v && setView(v)}
            aria-label="View"
          >
            <ToggleButton value="day" data-testid="view-day-button">
              Day
            </ToggleButton>
            <ToggleButton value="week" data-testid="view-week-button">
              Week
            </ToggleButton>
          </ToggleButtonGroup>
          <div className="nav">
            <IconButton
              size="small"
              aria-label={view === 'day' ? 'Previous day' : 'Previous week'}
              onClick={() => setDate(shiftDays(date, view === 'day' ? -1 : -7))}
              data-testid="prev-button"
            >
              <ChevronLeftIcon />
            </IconButton>
            <TextField
              className="date-field"
              type="date"
              size="small"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              slotProps={{ htmlInput: { 'data-testid': 'date-input', 'aria-label': 'Date' } }}
            />
            <IconButton
              size="small"
              aria-label={view === 'day' ? 'Next day' : 'Next week'}
              onClick={() => setDate(shiftDays(date, view === 'day' ? 1 : 7))}
              data-testid="next-button"
            >
              <ChevronRightIcon />
            </IconButton>
            <Button
              size="small"
              variant="outlined"
              disabled={date === today}
              onClick={() => setDate(today)}
              data-testid="today-button"
            >
              Today
            </Button>
          </div>
        </div>
      </div>

      {appointments.isPending && <LoadingState label="Loading schedule" />}
      {appointments.isError && (
        <ErrorState message="The schedule could not be loaded." onRetry={() => void appointments.refetch()} />
      )}
      {appointments.isSuccess && (
        <div className={`days ${view}`} data-testid="schedule-days">
          {window.days.map((d) => (
            <DayView
              key={d}
              dateIso={d}
              variant={view}
              isToday={d === today}
              appointments={byDay.get(d) ?? []}
            />
          ))}
        </div>
      )}
    </section>
  )
}

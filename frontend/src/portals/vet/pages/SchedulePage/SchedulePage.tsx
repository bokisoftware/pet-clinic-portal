import './SchedulePage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Button from '@mui/material/Button'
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

  return (
    <section className="schedule-page" data-testid="schedule-page">
      <div className="toolbar">
        <Typography variant="h4" component="h2">
          Schedule
        </Typography>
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
            <Button
              size="small"
              onClick={() => setDate(shiftDays(date, view === 'day' ? -1 : -7))}
              data-testid="prev-button"
            >
              ‹
            </Button>
            <Button size="small" onClick={() => setDate(todayIso())} data-testid="today-button">
              Today
            </Button>
            <Button
              size="small"
              onClick={() => setDate(shiftDays(date, view === 'day' ? 1 : 7))}
              data-testid="next-button"
            >
              ›
            </Button>
          </div>
        </div>
      </div>

      {appointments.isPending && <LoadingState label="Loading schedule" />}
      {appointments.isError && (
        <ErrorState message="The schedule could not be loaded." onRetry={() => void appointments.refetch()} />
      )}
      {appointments.isSuccess && (
        <div className="days" data-testid="schedule-days">
          {window.days.map((d) => (
            <DayView key={d} dateIso={d} appointments={byDay.get(d) ?? []} />
          ))}
        </div>
      )}
    </section>
  )
}

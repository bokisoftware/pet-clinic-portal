import './SchedulePage.css'
import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import clsx from 'clsx'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import AddIcon from '@mui/icons-material/Add'
import { useNavigate, useSearchParams } from 'react-router'
import { dateIsoIn } from '../../../../api/format'
import { useAppointments } from '../../../../api/hooks/useAppointments'
import { useClinic, useClinicStaff } from '../../../../api/hooks/useClinics'
import { useNoShowRisk } from '../../../../api/hooks/useNoShowRisk'
import type { Appointment } from '../../../../api/types'
import { useAuth } from '../../../../auth/useAuth'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { PageHeader } from '../../../../components/PageHeader'
import { toShortId } from '../../../../lib/ids'
import { VetBookingDialog } from '../../components/VetBookingDialog'
import { AgendaList } from './AgendaList'
import type { Scope, View } from './calendar'
import { CalendarGrid } from './CalendarGrid'
import type { CalendarColumn } from './CalendarGrid/CalendarGrid'

const PHONE_QUERY = '(max-width: 719px)'

export function localDateIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function shiftDays(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return localDateIso(d)
}

function weekStart(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00`)
  const offset = (d.getDay() + 6) % 7
  return shiftDays(dateIso, -offset)
}

export function windowFor(view: View, dateIso: string): { from: string; to: string; days: string[] } {
  const start = view === 'day' ? dateIso : weekStart(dateIso)
  const count = view === 'day' ? 1 : 7
  const days = Array.from({ length: count }, (_, i) => shiftDays(start, i))
  return {
    from: new Date(`${shiftDays(start, -1)}T00:00:00`).toISOString(),
    to: new Date(`${shiftDays(start, count + 1)}T00:00:00`).toISOString(),
    days,
  }
}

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

function dayTitle(dateIso: string, view: View): string {
  const at = new Date(`${dateIso}T12:00:00`)
  return new Intl.DateTimeFormat(
    undefined,
    view === 'week' ? { weekday: 'short', day: 'numeric' } : { weekday: 'long' },
  ).format(at)
}

function isOpen(a: Appointment): boolean {
  return a.status === 'requested' || a.status === 'confirmed'
}

export function SchedulePage() {
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true })
  const [params, setParams] = useSearchParams()
  const view: View = params.get('view') === 'day' || (phone && params.get('view') !== 'week') ? 'day' : 'week'
  const scope: Scope = params.get('scope') === 'clinic' ? 'clinic' : 'mine'
  const { user } = useAuth()
  const navigate = useNavigate()
  const [booking, setBooking] = useState(false)
  const clinic = useClinic(user?.clinicSlug ?? undefined)
  const staff = useClinicStaff(user?.clinicSlug ?? undefined)
  const timeZone = clinic.data?.timezone
  const today = dateIsoIn(new Date().toISOString(), timeZone)
  const date = params.get('date') ?? today
  const range = windowFor(view, date)
  const appointments = useAppointments({ mine: scope === 'mine', from: range.from, to: range.to })
  const visible = (appointments.data ?? []).filter((a) =>
    range.days.includes(dateIsoIn(a.startsAt, timeZone)),
  )
  const risks = useNoShowRisk(
    visible.filter((a) => isOpen(a) && Date.parse(a.startsAt) > Date.now()).map((a) => a.id),
  )

  function set(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key)
      else next.set(key, value)
    }
    setParams(next, { replace: true })
  }

  const step = view === 'day' ? 1 : 7
  const byDay = (day: string) => visible.filter((a) => dateIsoIn(a.startsAt, timeZone) === day)

  const vetColumns: CalendarColumn[] =
    view === 'day' && scope === 'clinic'
      ? (staff.data ?? []).map((vet) => ({
          key: vet.id,
          title: vet.displayName,
          subtitle: vet.specialties.join(', '),
          date,
          isToday: date === today,
          appointments: byDay(date).filter((a) => a.vetUserId === vet.id),
          dayTestId: false,
        }))
      : []
  const dayColumns: CalendarColumn[] = range.days.map((day) => ({
    key: day,
    title: dayTitle(day, view),
    date: day,
    isToday: day === today,
    appointments: byDay(day),
    dayTestId: true,
  }))
  const columns = vetColumns.length > 0 ? vetColumns : dayColumns

  return (
    <Stack className="schedule-page" data-testid="schedule-page">
      <PageHeader
        title="Schedule"
        actions={
          <Stack direction="row" className="switches">
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setBooking(true)}
              data-testid="new-appointment-button"
            >
              New appointment
            </Button>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={scope}
              onChange={(_, value: Scope | null) => value && set({ scope: value === 'mine' ? null : value })}
              aria-label="Whose appointments"
            >
              <ToggleButton value="mine" data-testid="scope-mine-button">
                Mine
              </ToggleButton>
              <ToggleButton value="clinic" data-testid="scope-clinic-button">
                Clinic
              </ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={view}
              onChange={(_, value: View | null) => value && set({ view: value })}
              aria-label="Calendar view"
            >
              <ToggleButton value="day" data-testid="view-day-button">
                Day
              </ToggleButton>
              <ToggleButton value="week" data-testid="view-week-button">
                Week
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        }
      />
      <VetBookingDialog
        open={booking}
        date={date}
        onClose={() => setBooking(false)}
        onBooked={(appointment) => void navigate(`/clinic/appointments/${toShortId(appointment.id)}`)}
      />
      <Stack direction="row" className="navigation">
        <Button
          variant="outlined"
          size="small"
          onClick={() => set({ date: null })}
          disabled={range.days.includes(today)}
          data-testid="today-button"
        >
          Today
        </Button>
        <IconButton
          aria-label="Previous"
          onClick={() => set({ date: shiftDays(date, -step) })}
          data-testid="prev-button"
        >
          <ChevronLeftIcon />
        </IconButton>
        <IconButton
          aria-label="Next"
          onClick={() => set({ date: shiftDays(date, step) })}
          data-testid="next-button"
        >
          <ChevronRightIcon />
        </IconButton>
        <Typography variant="h6" component="p" className="range" data-testid="schedule-range">
          {rangeLabel(view, range.days)}
        </Typography>
        <TextField
          type="date"
          size="small"
          hiddenLabel
          className="date-field"
          value={date}
          onChange={(event) => event.target.value && set({ date: event.target.value })}
          slotProps={{ htmlInput: { 'aria-label': 'Go to date', 'data-testid': 'date-input' } }}
        />
      </Stack>
      {appointments.isPending && <LoadingState label="Loading the schedule" />}
      {appointments.isError && (
        <ErrorState message="The schedule could not be loaded." onRetry={() => void appointments.refetch()} />
      )}
      {appointments.isPlaceholderData && (
        <LinearProgress
          className="refreshing"
          aria-label="Loading the schedule"
          data-testid="schedule-refreshing"
        />
      )}
      {appointments.data && (
        <Box
          className={clsx('calendar-area', appointments.isPlaceholderData && 'stale')}
          aria-busy={appointments.isPlaceholderData}
        >
          {phone ? (
            <AgendaList
              days={range.days.map((day) => ({
                date: day,
                label: rangeLabel('day', [day]),
                isToday: day === today,
                appointments: byDay(day),
              }))}
            />
          ) : (
            <CalendarGrid
              columns={columns}
              hours={clinic.data?.openingHours}
              timeZone={timeZone}
              risks={risks.data}
              showVet={scope === 'clinic' && view === 'week'}
              dayTestIdOnGrid={vetColumns.length > 0 ? date : undefined}
            />
          )}
        </Box>
      )}
    </Stack>
  )
}

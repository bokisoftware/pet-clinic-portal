import './BookAppointmentPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Link from '@mui/material/Link'
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../../../../api/client'
import { todayIso } from '../../../../api/format'
import { useAvailability, useCreateAppointment } from '../../../../api/hooks/useAppointments'
import { useClinicStaff, useClinicTimeZone } from '../../../../api/hooks/useClinics'
import { usePets } from '../../../../api/hooks/usePets'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { ClinicStaffPicker } from './ClinicStaffPicker'
import { SlotPicker } from './SlotPicker'
import { toUuid } from '../../../../lib/ids'

const DURATIONS = [15, 30, 60]

export function BookAppointmentPage() {
  const { clinicSlug = '' } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const pets = usePets()
  const staff = useClinicStaff(clinicSlug)
  const create = useCreateAppointment()
  const timeZone = useClinicTimeZone()

  const [petId, setPetId] = useState(toUuid(search.get('petId') ?? ''))
  const [vetUserId, setVetUserId] = useState<string | undefined>(undefined)
  const [date, setDate] = useState('')
  const [durationMinutes, setDuration] = useState(() => {
    const d = Number(search.get('duration'))
    return DURATIONS.includes(d) ? d : 30
  })
  const [startsAt, setStartsAt] = useState<string | undefined>(undefined)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const availability = useAvailability(clinicSlug, vetUserId, date || undefined, durationMinutes)
  const chosenPet = petId || pets.data?.[0]?.id || ''
  const canBook = Boolean(chosenPet && vetUserId && startsAt && reason.trim())

  async function book() {
    if (!vetUserId || !startsAt) return
    setError(null)
    try {
      await create.mutateAsync({
        petId: chosenPet,
        vetUserId,
        startsAt,
        durationMinutes,
        reason: reason.trim(),
      })
      void navigate(`/portal/${clinicSlug}/appointments`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Booking failed. Try again.')
      void availability.refetch()
    }
  }

  return (
    <section className="book-appointment-page" data-testid="book-appointment-page">
      <Link
        className="back"
        component={RouterLink}
        to={`/portal/${clinicSlug}/appointments`}
        data-testid="back-to-appointments-link"
      >
        ← Appointments
      </Link>
      <Typography variant="h4" component="h2">
        Book an appointment
      </Typography>

      {(pets.isPending || staff.isPending) && <LoadingState label="Loading" />}
      {(pets.isError || staff.isError) && (
        <ErrorState
          message="The booking form could not be loaded."
          onRetry={() => {
            void pets.refetch()
            void staff.refetch()
          }}
        />
      )}
      {pets.isSuccess && pets.data.length === 0 && (
        <Button
          className="add-pet"
          variant="contained"
          component={RouterLink}
          to={`/portal/${clinicSlug}/pets`}
          data-testid="book-add-pet"
        >
          Add a pet first
        </Button>
      )}
      {pets.isSuccess && pets.data.length > 0 && staff.isSuccess && (
        <div className="form">
          <TextField
            select
            label="Pet"
            value={chosenPet}
            onChange={(e) => setPetId(e.target.value)}
            slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'pet-select' } }}
          >
            {pets.data.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </TextField>

          <Typography variant="h6" component="h3">
            Vet
          </Typography>
          <ClinicStaffPicker
            staff={staff.data}
            value={vetUserId}
            onChange={(id) => {
              setVetUserId(id)
              setStartsAt(undefined)
            }}
          />

          <Typography variant="h6" component="h3">
            Day and length
          </Typography>
          <div className="row">
            <TextField
              type="date"
              label="Date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                setStartsAt(undefined)
              }}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { 'data-testid': 'date-input', min: todayIso() },
              }}
            />
            <TextField
              select
              label="Length"
              value={durationMinutes}
              onChange={(e) => {
                setDuration(Number(e.target.value))
                setStartsAt(undefined)
              }}
              slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'duration-select' } }}
            >
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d} minutes
                </option>
              ))}
            </TextField>
          </div>

          {vetUserId && date && (
            <>
              <Typography variant="h6" component="h3">
                Time
              </Typography>
              {availability.isError ? (
                <ErrorState
                  message="Free times could not be loaded."
                  onRetry={() => void availability.refetch()}
                />
              ) : (
                <SlotPicker
                  slots={availability.data?.slots}
                  isPending={availability.isPending}
                  value={startsAt}
                  timeZone={timeZone}
                  onChange={setStartsAt}
                />
              )}
            </>
          )}

          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            multiline
            minRows={2}
            slotProps={{ htmlInput: { 'data-testid': 'reason-input' } }}
          />

          {error && (
            <Alert severity="error" data-testid="booking-error">
              {error}
            </Alert>
          )}
          <Button
            className="submit"
            variant="contained"
            size="large"
            disabled={!canBook || create.isPending}
            onClick={() => void book()}
            data-testid="book-button"
          >
            Book
          </Button>
        </div>
      )}
    </section>
  )
}

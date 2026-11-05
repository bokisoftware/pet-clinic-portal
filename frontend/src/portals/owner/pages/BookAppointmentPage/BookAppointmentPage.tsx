import './BookAppointmentPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import clsx from 'clsx';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router';
import { errorMessage } from '../../../../api/problems';
import { clinicTimeNote, formatTime, todayIso } from '../../../../lib/format';
import { EmptyState } from '../../../../components/EmptyState';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { toUuid } from '../../../../lib/ids';
import { BOOKING_STEPS, durationFrom } from '../../lib/booking';
import { formatWeekdayDate } from '../../lib/dates';
import { ClinicStaffPicker } from './ClinicStaffPicker';
import { PetPicker } from './PetPicker';
import { ReviewStep } from './ReviewStep';
import { AppointmentTimePicker } from '../../../../components/AppointmentTimePicker';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listPetsOptions,
  createAppointmentMutation,
  listClinicStaffOptions,
  getMetaOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { PET, VET, TIME, REASON, REVIEW } from './BookAppointmentPage.constants';
import { ownerPath } from '../../../../app/paths';

export function BookAppointmentPage() {
  const { clinicSlug = '' } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const pets = useQuery(listPetsOptions());
  const staff = useQuery(listClinicStaffOptions({ path: { slug: clinicSlug } }));
  const create = useMutation(createAppointmentMutation());
  const timeZone = useClinicTimeZone();
  const appointmentsUrl = ownerPath.appointments(clinicSlug);

  const [step, setStep] = useState(() => (search.get('petId') ? VET : PET));
  const [petId, setPetId] = useState(toUuid(search.get('petId') ?? ''));
  const [vetUserId, setVetUserId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState(todayIso());
  const meta = useQuery({ ...getMetaOptions(), staleTime: Infinity });
  const [chosenDuration, setDuration] = useState<number | null>(null);
  const durationMinutes = chosenDuration ?? (meta.data ? durationFrom(search.get('duration'), meta.data) : 0);
  const [startsAt, setStartsAt] = useState<string | undefined>(undefined);
  const [reason, setReason] = useState(search.get('reason') ?? '');
  const [error, setError] = useState<string | null>(null);

  const chosenPet = pets.data?.find((pet) => pet.id === petId) ?? pets.data?.[0];
  const chosenVet = staff.data?.find((vet) => vet.id === vetUserId);
  const ready = [Boolean(chosenPet), Boolean(chosenVet), Boolean(startsAt), Boolean(reason.trim()), true];
  const reachable = (target: number) => ready.slice(0, target).every(Boolean);

  async function book() {
    if (!chosenPet || !vetUserId || !startsAt) return;
    setError(null);
    try {
      await create.mutateAsync({
        body: {
          petId: chosenPet.id,
          vetUserId,
          startsAt,
          durationMinutes,
          reason: reason.trim(),
        },
      });
      void navigate(appointmentsUrl);
    } catch (err) {
      setError(errorMessage(err, 'Booking failed. Try again.'));
      setStartsAt(undefined);
    }
  }

  function changeSchedule(update: () => void) {
    update();
    setStartsAt(undefined);
  }

  const loaded = pets.isSuccess && staff.isSuccess && meta.isSuccess;

  return (
    <Box component="section" className="book-appointment-page" data-testid="book-appointment-page">
      <PageHeader
        title="Book a visit"
        back={{ to: appointmentsUrl, label: 'Appointments', testId: 'back-to-appointments-link' }}
      />
      {(pets.isPending || staff.isPending) && <LoadingState label="Loading" />}
      {(pets.isError || staff.isError) && (
        <ErrorState
          message="The booking form could not be loaded."
          onRetry={() => {
            void pets.refetch();
            void staff.refetch();
          }}
        />
      )}
      {loaded && pets.data.length === 0 && (
        <Paper variant="outlined">
          <EmptyState
            message="Add a pet before booking"
            action={
              <Button
                variant="outlined"
                component={RouterLink}
                to={ownerPath.pets(clinicSlug)}
                data-testid="book-add-pet"
              >
                Add pet
              </Button>
            }
          />
        </Paper>
      )}
      {loaded && pets.data.length > 0 && (
        <Stack className="wizard">
          <Stepper nonLinear activeStep={step} className="stepper">
            {BOOKING_STEPS.map((label, index) => (
              <Step
                key={label}
                className={clsx(index !== step && 'inactive')}
                completed={index < step && ready[index]}
              >
                <StepButton
                  aria-label={`Step ${index + 1}: ${label}`}
                  disabled={!reachable(index)}
                  onClick={() => setStep(index)}
                  data-testid={`booking-step-${label.toLowerCase()}`}
                >
                  {label}
                </StepButton>
              </Step>
            ))}
          </Stepper>
          <Paper variant="outlined" className="step">
            {step === PET && <PetPicker pets={pets.data} value={chosenPet?.id ?? ''} onChange={setPetId} />}
            {step === VET && (
              <ClinicStaffPicker
                staff={staff.data}
                value={vetUserId}
                onChange={(id) => changeSchedule(() => setVetUserId(id))}
              />
            )}
            {step === TIME && (
              <AppointmentTimePicker
                clinicSlug={clinicSlug}
                vetUserId={vetUserId}
                date={date}
                durationMinutes={durationMinutes}
                startsAt={startsAt}
                timeZone={timeZone}
                onDate={(next) => changeSchedule(() => setDate(next))}
                onDuration={(next) => changeSchedule(() => setDuration(next))}
                onSlot={setStartsAt}
              />
            )}
            {step === REASON && (
              <TextField
                label="Reason for the visit"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                multiline
                minRows={4}
                fullWidth
                autoFocus
                slotProps={{ htmlInput: { 'data-testid': 'reason-input', maxLength: 500 } }}
              />
            )}
            {step === REVIEW && (
              <ReviewStep
                onEdit={setStep}
                rows={[
                  { label: 'Pet', value: chosenPet?.name, step: PET },
                  { label: 'Vet', value: chosenVet?.displayName, step: VET },
                  {
                    label: 'When',
                    value: startsAt
                      ? `${formatWeekdayDate(startsAt, timeZone)}, ${formatTime(startsAt, timeZone)}${clinicTimeNote(startsAt, timeZone)} · ${durationMinutes} min`
                      : '—',
                    step: TIME,
                  },
                  { label: 'Reason', value: reason.trim(), step: REASON },
                ]}
              />
            )}
            {error && (
              <Alert severity="error" className="error" data-testid="booking-error">
                {error}
              </Alert>
            )}
          </Paper>
          <Stack direction="row" className="footer">
            {step > PET ? (
              <Button variant="outlined" onClick={() => setStep(step - 1)} data-testid="booking-back-button">
                Back
              </Button>
            ) : (
              <Button variant="outlined" component={RouterLink} to={appointmentsUrl}>
                Cancel
              </Button>
            )}
            {step < REVIEW ? (
              <Button
                variant="contained"
                disabled={!ready[step]}
                onClick={() => setStep(step + 1)}
                data-testid="booking-next-button"
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="contained"
                disabled={!ready.every(Boolean) || create.isPending}
                onClick={() => void book()}
                data-testid="book-button"
              >
                {create.isPending ? 'Booking' : 'Book visit'}
              </Button>
            )}
          </Stack>
        </Stack>
      )}
    </Box>
  );
}

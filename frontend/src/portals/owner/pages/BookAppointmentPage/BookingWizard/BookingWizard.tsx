import './BookingWizard.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import { createAppointmentMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { zCreateAppointmentBody } from '../../../../../api/generated/zod.gen';
import { errorMessage } from '../../../../../api/problems';
import { ownerPath } from '../../../../../app/paths';
import { AppointmentTimePicker } from '../../../../../components/appointments/AppointmentTimePicker';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { toAppointmentBody } from '../../../../../utils/booking';
import type { BookingValues } from '../../../../../utils/booking';
import { useBookingValues } from '../../../../../hooks/useBookingValues';
import { initialPetId, stepsReady } from '../BookAppointmentPage';
import { ClinicStaffPicker } from '../ClinicStaffPicker';
import { PetPicker } from '../PetPicker';
import type { Pet, StaffMember } from '../../../../../api/generated';

export type Props = {
  clinicSlug: string;
  pets: Pet[];
  staff: StaffMember[];
  timeZone: string | undefined;
  today: string;
  duration: number;
};

export function BookingWizard({ clinicSlug, pets, staff, timeZone, today, duration }: Props) {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const create = useMutation(createAppointmentMutation());
  const appointmentsUrl = ownerPath.appointments(clinicSlug);
  const form = useForm<BookingValues>({
    defaultValues: {
      petId: initialPetId(pets, search.get('petId')),
      vetUserId: '',
      date: today,
      durationMinutes: duration,
      startsAt: '',
      reason: search.get('reason') ?? '',
    },
    resolver: bodyResolver(zCreateAppointmentBody, toAppointmentBody),
  });
  const [anyVet, setAnyVet] = useState(true);
  const values = useBookingValues(form.control);
  const ready = stepsReady(values).every(Boolean);
  const reschedule = () => form.setValue('startsAt', '');

  const book = form.handleSubmit((submitted) =>
    create.mutate(
      { body: toAppointmentBody(submitted) },
      { onSuccess: () => void navigate(appointmentsUrl), onError: reschedule },
    ),
  );

  return (
    <Stack className="booking-wizard">
      <Paper variant="outlined" className="form">
        <section className="part" aria-labelledby="booking-pet">
          <Typography variant="subtitle2" component="h2" id="booking-pet">
            Pet
          </Typography>
          <PetPicker pets={pets} value={values.petId} onChange={(id) => form.setValue('petId', id)} />
        </section>
        <section className="part" aria-labelledby="booking-vet">
          <Typography variant="subtitle2" component="h2" id="booking-vet">
            Vet
          </Typography>
          <ClinicStaffPicker
            staff={staff}
            value={anyVet ? undefined : values.vetUserId}
            onChange={(id) => {
              setAnyVet(id === '');
              form.setValue('vetUserId', id);
              reschedule();
            }}
          />
        </section>
        <section className="part" aria-labelledby="booking-time">
          <Typography variant="subtitle2" component="h2" id="booking-time">
            Time
          </Typography>
          <AppointmentTimePicker
            clinicSlug={clinicSlug}
            vetUserId={anyVet ? undefined : values.vetUserId}
            anyOf={staff.map((vet) => vet.id)}
            hideLength
            date={values.date}
            durationMinutes={values.durationMinutes}
            startsAt={values.startsAt || undefined}
            timeZone={timeZone}
            onDate={(next) => {
              form.setValue('date', next);
              reschedule();
            }}
            onDuration={(next) => form.setValue('durationMinutes', next)}
            onSlot={(next, vetUserId) => {
              form.setValue('startsAt', next);
              form.setValue('vetUserId', vetUserId);
            }}
          />
        </section>
        <Controller
          name="reason"
          control={form.control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Reason"
              multiline
              minRows={2}
              fullWidth
              slotProps={{ htmlInput: { 'data-testid': 'reason-input', maxLength: 500 } }}
            />
          )}
        />
        {create.isError && (
          <Alert severity="error" data-testid="booking-error">
            {errorMessage(create.error, 'Booking failed. Try again.')}
          </Alert>
        )}
      </Paper>
      <Stack direction="row" className="footer">
        <Button variant="outlined" component={RouterLink} to={appointmentsUrl}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!ready || create.isPending}
          onClick={() => void book()}
          data-testid="book-button"
        >
          {create.isPending ? 'Booking' : 'Book visit'}
        </Button>
      </Stack>
    </Stack>
  );
}

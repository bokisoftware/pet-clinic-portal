import './VetBookingForm.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createAppointmentMutation,
  listClinicStaffOptions,
  listPatientsOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { zCreateAppointmentBody } from '../../../../../api/generated/zod.gen';
import { errorMessage } from '../../../../../api/problems';
import { useAuth } from '../../../../../auth/useAuth';
import { AppointmentTimePicker } from '../../../../../components/appointments/AppointmentTimePicker';
import { FormSheet } from '../../../../../components/ui/FormSheet';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { toAppointmentBody } from '../../../../../utils/booking';
import type { BookingValues } from '../../../../../utils/booking';
import { useBookingValues } from '../../../../../hooks/useBookingValues';
import { REASON_MAX_LENGTH } from '../VetBookingDialog';
import { bookingTitle, firstDay, patientLabel } from '../VetBookingDialog';
import type { BookingSetup, Props as DialogProps } from '../VetBookingDialog';

export type Props = DialogProps & { setup: BookingSetup };

export function VetBookingForm({ open, patient, date, onClose, onBooked, setup }: Props) {
  const { user } = useAuth();
  const { slug, timeZone } = setup;
  const staff = useQuery({ ...listClinicStaffOptions({ path: { slug } }), enabled: open });
  const patients = useQuery({
    ...listPatientsOptions({ query: { includeArchived: false } }),
    enabled: open && !patient,
  });
  const create = useMutation(createAppointmentMutation());
  const form = useForm<BookingValues>({
    defaultValues: {
      petId: patient?.pet.id ?? '',
      vetUserId: user?.id ?? '',
      date: firstDay(date, setup.today),
      durationMinutes: setup.duration,
      startsAt: '',
      reason: '',
    },
    resolver: bodyResolver(zCreateAppointmentBody, toAppointmentBody),
  });
  const values = useBookingValues(form.control);
  const { errors } = form.formState;
  const bookable = (patients.data ?? []).filter((row) => row.pet.archivedAt === null);
  const reschedule = () => form.setValue('startsAt', '');

  const submit = form.handleSubmit((submitted) =>
    create.mutate({ body: toAppointmentBody(submitted) }, { onSuccess: onBooked, onError: reschedule }),
  );

  return (
    <FormSheet
      className="vet-booking-form"
      open={open}
      onClose={onClose}
      maxWidth="md"
      title={bookingTitle(patient)}
      onSubmit={(event) => void submit(event)}
      submitLabel="Book"
      submitting={create.isPending}
      submitTestId="book-appointment-submit"
      testId="vet-booking-dialog"
    >
      {!patient && (
        <Autocomplete
          options={bookable}
          value={bookable.find((row) => row.pet.id === values.petId) ?? null}
          loading={patients.isPending}
          getOptionLabel={patientLabel}
          getOptionKey={(row) => row.pet.id}
          isOptionEqualToValue={(option, value) => option.pet.id === value.pet.id}
          onChange={(_, value) => {
            form.setValue('petId', value?.pet.id ?? '');
            form.clearErrors('petId');
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Patient"
              error={Boolean(errors.petId)}
              helperText={errors.petId && 'Choose a patient'}
              slotProps={{ htmlInput: { ...params.inputProps, 'data-testid': 'booking-patient-input' } }}
            />
          )}
        />
      )}
      <TextField
        select
        label="Vet"
        value={values.vetUserId}
        onChange={(event) => {
          form.setValue('vetUserId', event.target.value);
          reschedule();
        }}
        slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'booking-vet-select' } }}
      >
        {(staff.data ?? []).map((vet) => (
          <option key={vet.id} value={vet.id}>
            {vet.displayName}
          </option>
        ))}
      </TextField>
      <AppointmentTimePicker
        clinicSlug={slug}
        vetUserId={values.vetUserId || undefined}
        date={values.date}
        durationMinutes={values.durationMinutes}
        startsAt={values.startsAt || undefined}
        timeZone={timeZone}
        onDate={(next) => {
          form.setValue('date', next);
          reschedule();
        }}
        onDuration={(next) => {
          form.setValue('durationMinutes', next);
          reschedule();
        }}
        onSlot={(next) => {
          form.setValue('startsAt', next);
          form.clearErrors('startsAt');
        }}
      />
      {errors.startsAt && (
        <Alert severity="warning" data-testid="booking-slot-error">
          Choose a free time
        </Alert>
      )}
      <Controller
        name="reason"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Reason"
            multiline
            minRows={2}
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'booking-reason-input', maxLength: REASON_MAX_LENGTH } }}
          />
        )}
      />
      {create.isError && (
        <Alert severity="error" data-testid="booking-error">
          {errorMessage(create.error, 'Booking failed. Try again.')}
        </Alert>
      )}
    </FormSheet>
  );
}

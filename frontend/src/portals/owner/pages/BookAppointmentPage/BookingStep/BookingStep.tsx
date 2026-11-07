import './BookingStep.css';
import TextField from '@mui/material/TextField';
import { Controller } from 'react-hook-form';
import { AppointmentTimePicker } from '../../../../../components/appointments/AppointmentTimePicker';
import { ClinicStaffPicker } from '../ClinicStaffPicker';
import { PetPicker } from '../PetPicker';
import { ReviewStep } from '../ReviewStep';
import { PET, REASON, REVIEW, TIME, VET } from '../BookAppointmentPage.constants';
import { reviewRows } from '../BookAppointmentPage.helpers';
import type { Props } from './BookingStep.types';

export function BookingStep({ step, form, values, pets, staff, clinicSlug, timeZone, onEdit }: Props) {
  const reschedule = () => form.setValue('startsAt', '');

  return (
    <div className="booking-step">
      {step === PET && (
        <PetPicker pets={pets} value={values.petId} onChange={(id) => form.setValue('petId', id)} />
      )}
      {step === VET && (
        <ClinicStaffPicker
          staff={staff}
          value={values.vetUserId || undefined}
          onChange={(id) => {
            form.setValue('vetUserId', id);
            reschedule();
          }}
        />
      )}
      {step === TIME && (
        <AppointmentTimePicker
          clinicSlug={clinicSlug}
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
          onSlot={(next) => form.setValue('startsAt', next)}
        />
      )}
      {step === REASON && (
        <Controller
          name="reason"
          control={form.control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Reason for the visit"
              multiline
              minRows={4}
              fullWidth
              autoFocus
              slotProps={{ htmlInput: { 'data-testid': 'reason-input', maxLength: 500 } }}
            />
          )}
        />
      )}
      {step === REVIEW && <ReviewStep onEdit={onEdit} rows={reviewRows(values, pets, staff, timeZone)} />}
    </div>
  );
}

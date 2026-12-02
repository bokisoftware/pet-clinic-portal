import './RescheduleDialog.css';
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import { useMutation } from '@tanstack/react-query';
import { rescheduleAppointmentMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { errorMessage } from '../../../api/problems';
import { dateIsoIn, todayIso } from '../../../utils/format';
import { FormSheet } from '../../ui/FormSheet';
import { AppointmentTimePicker } from '../AppointmentTimePicker';
import type { Appointment } from '../../../api/generated';

export type Props = {
  open: boolean;
  appointment: Pick<Appointment, 'id' | 'petName' | 'vetUserId' | 'startsAt' | 'endsAt'>;
  clinicSlug: string;
  timeZone: string | undefined;
  onClose: () => void;
};

export function RescheduleDialog({ open, appointment, clinicSlug, timeZone, onClose }: Props) {
  const move = useMutation(rescheduleAppointmentMutation());
  const today = todayIso(timeZone);
  const current = dateIsoIn(appointment.startsAt, timeZone);
  const [date, setDate] = useState(current > today ? current : today);
  const [startsAt, setStartsAt] = useState('');
  const minutes = Math.round((Date.parse(appointment.endsAt) - Date.parse(appointment.startsAt)) / 60_000);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startsAt) return;
    move.mutate({ path: { id: appointment.id }, body: { startsAt } }, { onSuccess: onClose });
  }

  return (
    <FormSheet
      className="reschedule-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={`Move ${appointment.petName}'s visit`}
      onSubmit={submit}
      submitLabel="Move"
      submitting={move.isPending || !startsAt}
      submitTestId="confirm-reschedule-button"
      testId="reschedule-dialog"
    >
      <AppointmentTimePicker
        clinicSlug={clinicSlug}
        vetUserId={appointment.vetUserId}
        date={date}
        durationMinutes={minutes}
        startsAt={startsAt || undefined}
        timeZone={timeZone}
        hideLength
        onDate={(next) => {
          setDate(next);
          setStartsAt('');
        }}
        onDuration={() => undefined}
        onSlot={(next) => setStartsAt(next)}
      />
      {move.isError && (
        <Alert severity="error" data-testid="reschedule-error">
          {errorMessage(move.error, 'The visit could not be moved. Try another time.')}
        </Alert>
      )}
    </FormSheet>
  );
}

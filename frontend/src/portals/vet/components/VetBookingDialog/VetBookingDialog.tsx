import './VetBookingDialog.css';
import { useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { errorMessage } from '../../../../api/client';
import { dateIsoIn } from '../../../../lib/format';
import type { Appointment, Patient } from '../../../../api/generated/portal';
import { useAuth } from '../../../../auth/useAuth';
import { AppointmentTimePicker } from '../../../../components/AppointmentTimePicker';
import { FormSheet } from '../../../../components/FormSheet';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createAppointmentMutation,
  getClinicOptions,
  listClinicStaffOptions,
  listPatientsOptions,
  getMetaOptions,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';

type Props = {
  open: boolean;
  patient?: Patient | undefined;
  date?: string | undefined;
  onClose: () => void;
  onBooked: (appointment: Appointment) => void;
};

type Errors = Partial<Record<'patient' | 'slot' | 'reason' | 'root', string | undefined>>;

function patientLabel(row: Patient): string {
  return `${row.pet.name} · ${row.owner.displayName}`;
}

export function VetBookingDialog({ open, patient, date, onClose, onBooked }: Props) {
  const { user } = useAuth();
  const slug = user?.clinicSlug ?? '';
  const clinic = useQuery({ ...getClinicOptions({ path: { slug } }), enabled: slug !== '' });
  const staff = useQuery({ ...listClinicStaffOptions({ path: { slug } }), enabled: open && slug !== '' });
  const patients = useQuery({
    ...listPatientsOptions({ query: { includeArchived: false } }),
    enabled: open && !patient,
  });
  const create = useMutation(createAppointmentMutation());
  const timeZone = clinic.data?.timezone;
  const today = dateIsoIn(new Date().toISOString(), timeZone);
  const [chosen, setChosen] = useState<Patient | null>(null);
  const [vetUserId, setVetUserId] = useState('');
  const [day, setDay] = useState('');
  const meta = useQuery({ ...getMetaOptions(), staleTime: Infinity });
  const [chosenDuration, setDurationMinutes] = useState<number | null>(null);
  const durationMinutes = chosenDuration ?? meta.data?.defaultAppointmentDuration ?? 0;
  const [startsAt, setStartsAt] = useState<string | undefined>();
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!open) return;
    setChosen(patient ?? null);
    setVetUserId(user?.id ?? '');
    setDay(date && date > today ? date : today);
    setDurationMinutes(null);
    setStartsAt(undefined);
    setReason('');
    setErrors({});
  }, [open, patient, date, today, user?.id]);

  const selected = patient ?? chosen;
  const bookable = (patients.data ?? []).filter((row) => row.pet.archivedAt === null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Errors = {};
    if (!selected) next.patient = 'Choose a patient';
    if (!startsAt) next.slot = 'Choose a free time';
    if (!reason.trim()) next.reason = 'Reason is required';
    setErrors(next);
    if (!selected || !startsAt || !reason.trim()) return;
    try {
      const booked = await create.mutateAsync({
        body: {
          petId: selected.pet.id,
          vetUserId,
          startsAt,
          durationMinutes,
          reason: reason.trim(),
        },
      });
      onBooked(booked);
    } catch (err) {
      setStartsAt(undefined);
      setErrors({ root: errorMessage(err, 'Booking failed. Try again.') });
    }
  }

  return (
    <FormSheet
      className="vet-booking-dialog"
      open={open}
      onClose={onClose}
      maxWidth="md"
      title={patient ? `Book ${patient.pet.name}` : 'New appointment'}
      onSubmit={(event) => void submit(event)}
      submitLabel="Book"
      submitting={create.isPending}
      submitTestId="book-appointment-submit"
      testId="vet-booking-dialog"
    >
      {!patient && (
        <Autocomplete
          options={bookable}
          value={chosen}
          loading={patients.isPending}
          getOptionLabel={patientLabel}
          getOptionKey={(row) => row.pet.id}
          isOptionEqualToValue={(a, b) => a.pet.id === b.pet.id}
          onChange={(_, value) => {
            setChosen(value);
            setErrors((current) => ({ ...current, patient: undefined }));
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Patient"
              error={Boolean(errors.patient)}
              helperText={errors.patient}
              slotProps={{ htmlInput: { ...params.inputProps, 'data-testid': 'booking-patient-input' } }}
            />
          )}
        />
      )}
      <TextField
        select
        label="Vet"
        value={vetUserId}
        onChange={(event) => {
          setVetUserId(event.target.value);
          setStartsAt(undefined);
        }}
        slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'booking-vet-select' } }}
      >
        {(staff.data ?? []).map((vet) => (
          <option key={vet.id} value={vet.id}>
            {vet.displayName}
          </option>
        ))}
      </TextField>
      {slug && day && (
        <AppointmentTimePicker
          clinicSlug={slug}
          vetUserId={vetUserId || undefined}
          date={day}
          durationMinutes={durationMinutes}
          startsAt={startsAt}
          timeZone={timeZone}
          onDate={(value) => {
            setDay(value);
            setStartsAt(undefined);
          }}
          onDuration={(value) => {
            setDurationMinutes(value);
            setStartsAt(undefined);
          }}
          onSlot={(value) => {
            setStartsAt(value);
            setErrors((current) => ({ ...current, slot: undefined }));
          }}
        />
      )}
      {errors.slot && (
        <Alert severity="warning" data-testid="booking-slot-error">
          {errors.slot}
        </Alert>
      )}
      <TextField
        label="Reason"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        multiline
        minRows={2}
        error={Boolean(errors.reason)}
        helperText={errors.reason}
        slotProps={{ htmlInput: { 'data-testid': 'booking-reason-input', maxLength: 500 } }}
      />
      {errors.root && (
        <Alert severity="error" data-testid="booking-error">
          {errors.root}
        </Alert>
      )}
    </FormSheet>
  );
}

import './VetBookingDialog.css';
import { useQuery } from '@tanstack/react-query';
import { getClinicOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { useBookingDefaults } from '../../../../hooks/useBookingDefaults';
import { VetBookingForm } from './VetBookingForm';
import type { Appointment, Patient } from '../../../../api/generated';
import { zCreateAppointmentBody } from '../../../../api/generated/zod.gen';

export const REASON_MAX_LENGTH = zCreateAppointmentBody.shape.reason.maxLength ?? undefined;

export function patientLabel(row: Patient): string {
  return `${row.pet.name} · ${row.owner.displayName}`;
}

export function bookingTitle(patient: Patient | undefined): string {
  return patient ? `Book ${patient.pet.name}` : 'New appointment';
}

export function firstDay(date: string | undefined, today: string): string {
  return date && date > today ? date : today;
}

export type Props = {
  open: boolean;
  patient?: Patient | undefined;
  date?: string | undefined;
  onClose: () => void;
  onBooked: (appointment: Appointment) => void;
};

export type BookingSetup = { slug: string; timeZone: string | undefined; today: string; duration: number };

export function VetBookingDialog(props: Props) {
  const { user } = useAuth();
  const slug = user?.clinicSlug ?? '';
  const clinic = useQuery({ ...getClinicOptions({ path: { slug } }), enabled: slug !== '' });
  const timeZone = clinic.data?.timezone;
  const { today, duration } = useBookingDefaults(timeZone);

  if (clinic.data && duration !== null)
    return <VetBookingForm {...props} setup={{ slug, timeZone, today, duration }} />;
  return (
    <FormSheet
      className="vet-booking-dialog"
      open={props.open}
      onClose={props.onClose}
      maxWidth="md"
      title={bookingTitle(props.patient)}
      onSubmit={(event) => event.preventDefault()}
      submitLabel="Book"
      submitting
      submitTestId="book-appointment-submit"
      testId="vet-booking-dialog"
    >
      <LoadingState label="Loading" />
    </FormSheet>
  );
}

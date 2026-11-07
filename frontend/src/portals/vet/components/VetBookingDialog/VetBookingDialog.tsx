import './VetBookingDialog.css';
import { useQuery } from '@tanstack/react-query';
import { getClinicOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { FormSheet } from '../../../../components/ui/FormSheet';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { useBookingDefaults } from '../../../../lib/useBookingDefaults';
import { VetBookingForm } from './VetBookingForm';
import { bookingTitle } from './VetBookingDialog.helpers';
import type { Props } from './VetBookingDialog.types';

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

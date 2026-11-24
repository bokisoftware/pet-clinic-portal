import './BookAppointmentPage.css';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { listClinicStaffOptions, listPetsOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { useBookingDefaults } from '../../../../lib/useBookingDefaults';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { BookingWizard } from './BookingWizard';

export function BookAppointmentPage() {
  const { clinicSlug = '' } = useParams();
  const [search] = useSearchParams();
  const pets = useQuery(listPetsOptions());
  const staff = useQuery(listClinicStaffOptions({ path: { slug: clinicSlug } }));
  const timeZone = useClinicTimeZone();
  const { today, duration } = useBookingDefaults(timeZone, search.get('duration'));
  const ready = pets.isSuccess && staff.isSuccess && duration !== null;

  return (
    <Box component="section" className="book-appointment-page" data-testid="book-appointment-page">
      <PageHeader
        title="Book appointment"
        back={{
          to: ownerPath.appointments(clinicSlug),
          label: 'Appointments',
          testId: 'back-to-appointments-link',
        }}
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
      {ready && pets.data.length === 0 && (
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
      {ready && pets.data.length > 0 && (
        <BookingWizard
          clinicSlug={clinicSlug}
          pets={pets.data}
          staff={staff.data}
          timeZone={timeZone}
          today={today}
          duration={duration}
        />
      )}
    </Box>
  );
}

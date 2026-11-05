import './HomePage.css';
import { useNow } from '../../../../lib/useNow';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import { Link as RouterLink, useParams } from 'react-router';
import { todayIso } from '../../../../lib/format';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { Panel } from '../../components/Panel';
import { PetTile } from '../../components/PetTile';
import { VaccinationList } from '../../components/VaccinationList';
import { upcomingAppointments } from '../../lib/appointments';
import { groupByVisit, needsAttention, vaccinationsOf } from '../../lib/vaccinations';
import { UpcomingVisitList } from './UpcomingVisitList';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useQuery, useQueries } from '@tanstack/react-query';
import {
  listPetsOptions,
  listAppointmentsOptions,
  listPetRecordsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { UPCOMING_SHOWN } from './HomePage.constants';
import { ownerPath } from '../../../../app/paths';

export function HomePage() {
  const now = useNow();
  const { clinicSlug = '' } = useParams();
  const pets = useQuery(listPetsOptions());
  const appointments = useQuery(listAppointmentsOptions());
  const timeZone = useClinicTimeZone();
  const records = useQueries({
    queries: (pets.data ?? []).map((pet) => listPetRecordsOptions({ path: { id: pet.id } })),
    combine: (results) => ({
      records: results.flatMap((result) => result.data ?? []),
      isPending: results.some((result) => result.isPending),
      isError: results.some((result) => result.isError),
      refetch: () => results.forEach((result) => void result.refetch()),
    }),
  });

  const upcoming = upcomingAppointments(appointments.data ?? [], now).slice(0, UPCOMING_SHOWN);
  const today = todayIso();
  const due = groupByVisit(
    (pets.data ?? [])
      .flatMap((pet) =>
        vaccinationsOf(
          records.records.filter((record) => record.petId === pet.id),
          today,
        ),
      )
      .filter(needsAttention)
      .sort((a, b) => a.nextDueAt.localeCompare(b.nextDueAt)),
  );

  return (
    <Box component="section" className="home-page" data-testid="home-page">
      <PageHeader
        title="Home"
        actions={
          <Button
            variant="contained"
            component={RouterLink}
            to={ownerPath.book(clinicSlug)}
            data-testid="home-book-button"
          >
            Book a visit
          </Button>
        }
      />
      {pets.isPending && <LoadingState label="Loading" />}
      {pets.isError && (
        <ErrorState message="Your pets could not be loaded." onRetry={() => void pets.refetch()} />
      )}
      {pets.isSuccess && (
        <Stack className="content">
          {pets.data.length === 0 ? (
            <Panel title="Pets">
              <EmptyState
                message="No pets yet"
                testId="home-pets-empty"
                action={
                  <Button variant="outlined" component={RouterLink} to={ownerPath.pets(clinicSlug)}>
                    Add pet
                  </Button>
                }
              />
            </Panel>
          ) : (
            <Box className="pets" data-testid="home-pets">
              {pets.data.map((pet) => (
                <PetTile key={pet.id} pet={pet} />
              ))}
            </Box>
          )}
          <Box className="columns">
            <Panel
              title="Upcoming"
              testId="home-upcoming"
              action={
                <Link
                  component={RouterLink}
                  to={ownerPath.appointments(clinicSlug)}
                  variant="body2"
                  data-testid="home-all-appointments"
                >
                  All appointments
                </Link>
              }
            >
              {appointments.isPending && <LoadingState label="Loading appointments" />}
              {appointments.isError && (
                <ErrorState
                  message="Appointments could not be loaded."
                  onRetry={() => void appointments.refetch()}
                />
              )}
              {appointments.isSuccess &&
                (upcoming.length === 0 ? (
                  <EmptyState message="Nothing booked" testId="home-upcoming-empty" />
                ) : (
                  <UpcomingVisitList appointments={upcoming} timeZone={timeZone} />
                ))}
            </Panel>
            <Panel title="Due" testId="home-due">
              {records.isPending && <LoadingState label="Loading vaccinations" />}
              {records.isError && (
                <ErrorState message="Vaccinations could not be loaded." onRetry={records.refetch} />
              )}
              {!records.isPending &&
                !records.isError &&
                (due.length === 0 ? (
                  <EmptyState message="Nothing due" testId="home-due-empty" />
                ) : (
                  <VaccinationList vaccinations={due} pets={pets.data} bookable />
                ))}
            </Panel>
          </Box>
        </Stack>
      )}
    </Box>
  );
}

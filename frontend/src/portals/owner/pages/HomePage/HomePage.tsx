import './HomePage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useNow } from '../../../../lib/useNow';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import { Link as RouterLink, useParams } from 'react-router';
import { todayIso } from '../../../../lib/format';
import { EmptyState } from '../../../../components/ui/EmptyState';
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
      data: results.flatMap((result) => result.data ?? []),
      isPending: results.some((result) => result.isPending),
      isError: results.some((result) => result.isError),
      refetch: () => Promise.all(results.map((result) => result.refetch())),
    }),
  });

  const upcoming = upcomingAppointments(appointments.data ?? [], now).slice(0, UPCOMING_SHOWN);
  const today = todayIso();
  const due = groupByVisit(
    (pets.data ?? [])
      .flatMap((pet) =>
        vaccinationsOf(
          records.data.filter((record) => record.petId === pet.id),
          today,
        ),
      )
      .filter(needsAttention)
      .sort((first, second) => first.nextDueAt.localeCompare(second.nextDueAt)),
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
            Book appointment
          </Button>
        }
      />
      <QueryView query={pets} loading="Loading" error="Your pets could not be loaded.">
        {(loadedPets) => (
          <Stack className="content">
            {loadedPets.length === 0 ? (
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
                {loadedPets.map((pet) => (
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
                <QueryView
                  query={appointments}
                  loading="Loading appointments"
                  error="Appointments could not be loaded."
                  isEmpty={() => upcoming.length === 0}
                  empty={<EmptyState message="Nothing booked" testId="home-upcoming-empty" />}
                >
                  {() => <UpcomingVisitList appointments={upcoming} timeZone={timeZone} />}
                </QueryView>
              </Panel>
              <Panel title="Due" testId="home-due">
                <QueryView
                  query={records}
                  loading="Loading vaccinations"
                  error="Vaccinations could not be loaded."
                  isEmpty={() => due.length === 0}
                  empty={<EmptyState message="Nothing due" testId="home-due-empty" />}
                >
                  {() => <VaccinationList vaccinations={due} pets={loadedPets} bookable />}
                </QueryView>
              </Panel>
            </Box>
          </Stack>
        )}
      </QueryView>
    </Box>
  );
}

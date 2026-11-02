import './HomePage.css';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import { Link as RouterLink, useParams } from 'react-router';
import { todayIso } from '../../../../api/format';
import { useAppointments } from '../../../../api/hooks/useAppointments';
import { useClinicTimeZone } from '../../../../api/hooks/useClinics';
import { useOwnerPetsRecords } from '../../../../api/hooks/useOwnerHome';
import { usePets } from '../../../../api/hooks/usePets';
import { EmptyState } from '../../../../components/EmptyState';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { Panel } from '../../components/Panel';
import { PetTile } from '../../components/PetTile';
import { VaccinationList } from '../../components/VaccinationList';
import { upcomingAppointments } from '../../lib/appointments';
import { groupByVisit, needsAttention, vaccinationsOf } from '../../lib/vaccinations';
import { UpcomingVisitList } from './UpcomingVisitList';

const UPCOMING_SHOWN = 3;

export function HomePage() {
  const { clinicSlug = '' } = useParams();
  const base = `/portal/${clinicSlug}`;
  const pets = usePets();
  const appointments = useAppointments();
  const timeZone = useClinicTimeZone();
  const records = useOwnerPetsRecords((pets.data ?? []).map((pet) => pet.id));

  const upcoming = upcomingAppointments(appointments.data ?? [], Date.now()).slice(0, UPCOMING_SHOWN);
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
            to={`${base}/appointments/new`}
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
                  <Button variant="outlined" component={RouterLink} to={`${base}/pets`}>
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
                  to={`${base}/appointments`}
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

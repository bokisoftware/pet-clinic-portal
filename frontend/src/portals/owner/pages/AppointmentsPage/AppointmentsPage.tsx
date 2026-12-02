import './AppointmentsPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useNow } from '../../../../hooks/useNow';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar';
import { appointmentStatusLabel } from '../../../../utils/status';
import { toShortId, toUuid } from '../../../../utils/ids';
import { AppointmentTable } from '../../components/AppointmentTable';
import { FilterSelect } from '../../components/FilterSelect';
import { pastAppointments, upcomingAppointments } from '../../lib/appointments';
import { useClinicTimeZone } from '../../../../hooks/useClinicTimeZone';
import { useQuery } from '@tanstack/react-query';
import {
  listPetsOptions,
  listAppointmentsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';
import type { TabItem } from '../../../../components/ui/TabBar/TabBar';
import { AppointmentStatus } from '../../../../api/generated';

const TABS: readonly TabItem<View>[] = [
  { value: 'upcoming', label: 'Upcoming', testId: 'tab-upcoming' },
  { value: 'past', label: 'Past', testId: 'tab-past' },
];

const STATUSES: Record<View, AppointmentStatus[]> = {
  upcoming: ['requested', 'confirmed'],
  past: Object.values(AppointmentStatus),
};

type View = 'upcoming' | 'past';

export function AppointmentsPage() {
  const { clinicSlug = '' } = useParams();
  const [params] = useSearchParams();
  const view = useTab(TABS);
  const appointments = useQuery(listAppointmentsOptions());
  const pets = useQuery(listPetsOptions());
  const timeZone = useClinicTimeZone();
  const now = useNow();

  const petFilter = toUuid(params.get('pet') ?? '');
  const all = appointments.data ?? [];
  const inView = view === 'upcoming' ? upcomingAppointments(all, now) : pastAppointments(all, now);
  const statusesInView = STATUSES[view].filter((status) =>
    inView.some((appointment) => appointment.status === status),
  );
  const requestedStatus = params.get('status') ?? '';
  const statusFilter = statusesInView.some((status) => status === requestedStatus) ? requestedStatus : '';
  const rows = inView.filter(
    (appointment) =>
      (!petFilter || appointment.petId === petFilter) &&
      (!statusFilter || appointment.status === statusFilter),
  );
  const petsList = pets.data ?? [];

  const toolbar = (
    <>
      {petsList.length > 1 && inView.length > 1 && (
        <FilterSelect
          param="pet"
          label="Pet"
          options={petsList.map((pet) => ({ value: toShortId(pet.id), label: pet.name }))}
          testId="appointments-pet-filter"
        />
      )}
      {statusesInView.length > 1 && (
        <FilterSelect
          param="status"
          label="Status"
          options={statusesInView.map((status) => ({
            value: status,
            label: appointmentStatusLabel(status).replace(/^./, (letter) => letter.toUpperCase()),
          }))}
          testId="appointments-status-filter"
        />
      )}
    </>
  );

  return (
    <Box component="section" className="appointments-page" data-testid="appointments-page">
      <PageHeader
        title="Appointments"
        actions={
          <Button
            variant="contained"
            component={RouterLink}
            to={ownerPath.book(clinicSlug)}
            data-testid="new-appointment-button"
          >
            Book visit
          </Button>
        }
      >
        <TabBar tabs={TABS} label="Appointments" />
      </PageHeader>
      <QueryView
        query={appointments}
        loading="Loading appointments"
        error="Appointments could not be loaded."
      >
        {() => (
          <AppointmentTable
            key={view}
            appointments={rows}
            pets={petsList}
            timeZone={timeZone}
            order={view === 'upcoming' ? 'asc' : 'desc'}
            showPet
            toolbar={toolbar}
            emptyMessage={view === 'upcoming' ? 'Nothing booked' : 'No past visits'}
            testId={view === 'upcoming' ? 'appointments-upcoming' : 'appointments-past'}
          />
        )}
      </QueryView>
    </Box>
  );
}

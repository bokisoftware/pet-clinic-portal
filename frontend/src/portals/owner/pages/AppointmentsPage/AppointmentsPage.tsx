import './AppointmentsPage.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router';
import { useAppointments, useCancelAppointment } from '../../../../api/hooks/useAppointments';
import { useClinicTimeZone } from '../../../../api/hooks/useClinics';
import { usePets } from '../../../../api/hooks/usePets';
import type { Appointment, AppointmentStatus } from '../../../../api/types';
import { ConfirmDialog } from '../../../../components/ConfirmDialog';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { TabBar, useTab, type TabItem } from '../../../../components/TabBar/TabBar';
import { appointmentStatusLabel } from '../../../../lib/status';
import { toShortId, toUuid } from '../../../../lib/ids';
import { AppointmentTable } from '../../components/AppointmentTable';
import { FilterSelect } from '../../components/FilterSelect';
import { PrepDialog } from '../../components/PrepDialog';
import { pastAppointments, upcomingAppointments } from '../../lib/appointments';

type View = 'upcoming' | 'past';

const TABS: readonly TabItem<View>[] = [
  { value: 'upcoming', label: 'Upcoming', testId: 'tab-upcoming' },
  { value: 'past', label: 'Past', testId: 'tab-past' },
];

const STATUSES: Record<View, AppointmentStatus[]> = {
  upcoming: ['requested', 'confirmed'],
  past: ['completed', 'cancelled', 'no_show', 'requested', 'confirmed'],
};

export function AppointmentsPage() {
  const { clinicSlug = '' } = useParams();
  const [params] = useSearchParams();
  const view = useTab(TABS);
  const appointments = useAppointments();
  const pets = usePets();
  const timeZone = useClinicTimeZone();
  const cancel = useCancelAppointment();
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [preparing, setPreparing] = useState<Appointment | null>(null);
  const now = Date.now();

  async function onConfirmCancel() {
    if (!cancelling) return;
    await cancel.mutateAsync({ id: cancelling.id });
    setCancelling(null);
  }

  const petFilter = toUuid(params.get('pet') ?? '');
  const all = appointments.data ?? [];
  const inView = view === 'upcoming' ? upcomingAppointments(all, now) : pastAppointments(all, now);
  const statusesInView = STATUSES[view].filter((status) => inView.some((a) => a.status === status));
  const requestedStatus = params.get('status') ?? '';
  const statusFilter = statusesInView.some((status) => status === requestedStatus) ? requestedStatus : '';
  const rows = inView.filter(
    (a) => (!petFilter || a.petId === petFilter) && (!statusFilter || a.status === statusFilter),
  );
  const petsList = pets.data ?? [];

  const toolbar = (
    <>
      {petsList.length > 1 && (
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
            label: appointmentStatusLabel(status).replace(/^./, (c) => c.toUpperCase()),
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
            to={`/portal/${clinicSlug}/appointments/new`}
            data-testid="new-appointment-button"
          >
            Book a visit
          </Button>
        }
      >
        <TabBar tabs={TABS} label="Appointments" />
      </PageHeader>
      {appointments.isPending && <LoadingState label="Loading appointments" />}
      {appointments.isError && (
        <ErrorState message="Appointments could not be loaded." onRetry={() => void appointments.refetch()} />
      )}
      {appointments.isSuccess && (
        <AppointmentTable
          key={view}
          appointments={rows}
          pets={petsList}
          now={now}
          timeZone={timeZone}
          order={view === 'upcoming' ? 'asc' : 'desc'}
          showPet
          toolbar={toolbar}
          emptyMessage={view === 'upcoming' ? 'Nothing booked' : 'No past visits'}
          testId={view === 'upcoming' ? 'appointments-upcoming' : 'appointments-past'}
          onCancel={setCancelling}
          {...(view === 'upcoming' ? { onPrepare: setPreparing } : {})}
        />
      )}
      <PrepDialog appointment={preparing} timeZone={timeZone} onClose={() => setPreparing(null)} />
      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this appointment?"
        confirmLabel="Cancel appointment"
        busy={cancel.isPending}
        onConfirm={onConfirmCancel}
        onClose={() => setCancelling(null)}
      />
    </Box>
  );
}

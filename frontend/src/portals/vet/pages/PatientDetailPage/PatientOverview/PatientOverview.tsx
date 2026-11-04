import './PatientOverview.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { formatDate, formatDateTime } from '../../../../../lib/format';
import type { Appointment, PetRecord } from '../../../../../api/generated/portal';
import { EmptyState } from '../../../../../components/EmptyState';
import { ErrorState } from '../../../../../components/ErrorState';
import { HistorySummary } from '../../../../../components/HistorySummary';
import { LoadingState } from '../../../../../components/LoadingState';
import { StatusDot } from '../../../../../components/StatusDot';
import type { Tone } from '../../../../../lib/status';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../lib/status';
import { DetailPanel } from '../../../components/DetailPanel';
import { vaccinationStatuses, type VaccinationStatus } from '../../../lib/patientRecords';
import { WeightTrendChart } from '../WeightTrendChart';
import { useQuery } from '@tanstack/react-query';
import { getPatientSynopsisOptions } from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { getPetWeightTrendOptions } from '../../../../../api/generated/insights/@tanstack/react-query.gen';

type Props = {
  petId: string;
  records: PetRecord[];
  appointments: Appointment[] | undefined;
  timeZone: string | undefined;
};

const UPCOMING_SHOWN = 4;

const VACCINATION_TONE: Record<VaccinationStatus['state'], Tone> = {
  overdue: 'error',
  due: 'warning',
  current: 'success',
  none: 'neutral',
};

function vaccinationLabel(status: VaccinationStatus): string {
  if (!status.nextDueAt) return 'No booster set';
  const date = formatDate(status.nextDueAt);
  if (status.state === 'overdue') return `Overdue since ${date}`;
  return `Due ${date}`;
}

function isUpcoming(appointment: Appointment, now: number): boolean {
  return (
    (appointment.status === 'requested' || appointment.status === 'confirmed') &&
    Date.parse(appointment.endsAt) >= now
  );
}

export function PatientOverview({ petId, records, appointments, timeZone }: Props) {
  const synopsis = useQuery({
    ...getPatientSynopsisOptions({ path: { id: petId } }),
    enabled: petId !== '',
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const trend = useQuery({
    ...getPetWeightTrendOptions({ path: { pet_id: petId } }),
    enabled: petId !== '',
    retry: 1,
  });
  const [params] = useSearchParams();
  const vaccinations = vaccinationStatuses(records);
  const now = Date.now();
  const upcoming = (appointments ?? [])
    .filter((appointment) => isUpcoming(appointment, now))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const appointmentsTab = new URLSearchParams(params);
  appointmentsTab.set('tab', 'appointments');

  return (
    <Box className="patient-overview" data-testid="patient-overview">
      <HistorySummary
        className="history"
        lines={synopsis.data?.lines}
        isPending={synopsis.isPending}
        isError={synopsis.isError}
        onRetry={() => void synopsis.refetch()}
      />
      <DetailPanel title="Weight" testId="patient-weight" className="weight">
        {trend.isPending && <LoadingState label="Loading weight" />}
        {trend.isError && (
          <ErrorState message="The weight trend could not be loaded." onRetry={() => void trend.refetch()} />
        )}
        {trend.data &&
          (trend.data.history.length === 0 ? (
            <EmptyState message="No weights recorded" />
          ) : (
            <WeightTrendChart trend={trend.data} />
          ))}
      </DetailPanel>
      <Stack className="side">
        <DetailPanel title="Vaccinations" testId="patient-vaccinations">
          {vaccinations.length === 0 ? (
            <EmptyState message="No vaccinations recorded" />
          ) : (
            <List disablePadding className="rows">
              {vaccinations.map((status) => (
                <ListItem
                  key={status.vaccine}
                  disableGutters
                  className="row"
                  data-testid="patient-vaccination"
                >
                  <Stack className="row-main">
                    <Typography variant="body1" className="row-title">
                      {status.vaccine}
                    </Typography>
                    <Typography variant="body2" className="muted">
                      Given {formatDate(status.givenAt)}
                    </Typography>
                  </Stack>
                  <StatusDot tone={VACCINATION_TONE[status.state]} label={vaccinationLabel(status)} />
                </ListItem>
              ))}
            </List>
          )}
        </DetailPanel>
        <DetailPanel
          title="Upcoming"
          testId="patient-upcoming"
          action={
            appointments &&
            appointments.length > 0 && (
              <Link
                component={RouterLink}
                to={`?${appointmentsTab.toString()}`}
                replace
                variant="body2"
                data-testid="all-appointments-link"
              >
                All appointments
              </Link>
            )
          }
        >
          {appointments === undefined ? (
            <LoadingState label="Loading appointments" />
          ) : upcoming.length === 0 ? (
            <EmptyState message="No upcoming appointments" />
          ) : (
            <List disablePadding className="rows">
              {upcoming.slice(0, UPCOMING_SHOWN).map((appointment) => (
                <ListItem key={appointment.id} disablePadding>
                  <ListItemButton
                    component={RouterLink}
                    to={`/clinic/appointments/${appointment.id}`}
                    className="row link"
                    data-testid="patient-upcoming-item"
                  >
                    <Stack className="row-main">
                      <Typography variant="body1" className="row-title">
                        {formatDateTime(appointment.startsAt, timeZone)}
                      </Typography>
                      <Typography variant="body2" className="muted" noWrap>
                        {appointment.reason} · {appointment.vetDisplayName}
                      </Typography>
                    </Stack>
                    <StatusDot
                      tone={appointmentStatusTone(appointment.status)}
                      label={appointmentStatusLabel(appointment.status)}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          )}
        </DetailPanel>
      </Stack>
    </Box>
  );
}

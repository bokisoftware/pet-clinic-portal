import { AiBadge } from '../../../../../components/ui/AiBadge';
import { useAiFeature } from '../../../../../hooks/useAiFeature';
import './PatientOverview.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import { useNow } from '../../../../../hooks/useNow';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { formatDate, formatDateTime } from '../../../../../utils/format';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { HistorySummary } from '../../../components/HistorySummary';
import { LoadingState } from '../../../../../components/ui/LoadingState';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../utils/status';
import { DetailPanel } from '../../../components/DetailPanel';
import { vaccinationStatuses } from '../../../lib/patientRecords';
import { WeightTrendChart } from '../WeightTrendChart';
import { useQuery } from '@tanstack/react-query';
import {
  getPatientSynopsisOptions,
  getPetWeightTrendOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { vetPath } from '../../../../../app/paths';
import type { Appointment, PetRecord } from '../../../../../api/generated';
import type { VaccinationStatus } from '../../../lib/patientRecords';
import type { Tone } from '../../../../../utils/status';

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

export type Props = {
  petId: string;
  records: PetRecord[];
  appointments: Appointment[] | undefined;
  timeZone: string | undefined;
};

export function PatientOverview({ petId, records, appointments, timeZone }: Props) {
  const summaryOn = useAiFeature('patient_summary');
  const synopsis = useQuery({
    ...getPatientSynopsisOptions({ path: { id: petId } }),
    enabled: petId !== '' && summaryOn,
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
  const now = useNow();
  const upcoming = (appointments ?? [])
    .filter((appointment) => isUpcoming(appointment, now))
    .sort((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt));
  const showUpcoming = appointments === undefined || upcoming.length > 0;
  const appointmentsTab = new URLSearchParams(params);
  appointmentsTab.set('tab', 'appointments');

  return (
    <Box className="patient-overview" data-testid="patient-overview">
      {summaryOn && (
        <HistorySummary
          className="history"
          lines={synopsis.data?.lines}
          isPending={synopsis.isPending}
          isError={synopsis.isError}
          onRetry={() => void synopsis.refetch()}
        />
      )}
      <DetailPanel
        title="Weight"
        action={<AiBadge feature="weight_alerts" />}
        testId="patient-weight"
        className="weight"
      >
        <QueryView
          query={trend}
          loading="Loading weight"
          error="The weight trend could not be loaded."
          isEmpty={(loaded) => loaded.history.length === 0}
          empty={<EmptyState message="No weights recorded" />}
        >
          {(loaded) => <WeightTrendChart trend={loaded} />}
        </QueryView>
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
        {showUpcoming && (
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
            {appointments === undefined && <LoadingState label="Loading appointments" />}
            {appointments !== undefined && upcoming.length > 0 && (
              <List disablePadding className="rows">
                {upcoming.slice(0, UPCOMING_SHOWN).map((appointment) => (
                  <ListItem key={appointment.id} disablePadding>
                    <ListItemButton
                      component={RouterLink}
                      to={vetPath.appointment(appointment.id)}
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
        )}
      </Stack>
    </Box>
  );
}

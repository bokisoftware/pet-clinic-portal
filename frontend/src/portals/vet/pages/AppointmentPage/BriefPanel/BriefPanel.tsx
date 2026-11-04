import './BriefPanel.css';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import { formatDate, formatKg } from '../../../../../lib/format';
import type { Appointment } from '../../../../../api/generated/portal';
import { EmptyState } from '../../../../../components/EmptyState';
import { ErrorState } from '../../../../../components/ErrorState';
import { HistorySummary } from '../../../../../components/HistorySummary';
import { LoadingState } from '../../../../../components/LoadingState';
import { StatusDot } from '../../../../../components/StatusDot';
import { DetailPanel } from '../../../components/DetailPanel';
import { RecordList } from '../../../components/RecordList';
import { useQuery } from '@tanstack/react-query';
import {
  getAppointmentBriefOptions,
  getAppointmentSynopsisOptions,
} from '../../../../../api/generated/portal/@tanstack/react-query.gen';

type Props = { appointment: Appointment };

function signed(kg: number): string {
  return `${kg > 0 ? '+' : kg < 0 ? '−' : ''}${formatKg(Math.abs(kg))}`;
}

export function BriefPanel({ appointment }: Props) {
  const path = { id: appointment.id };
  const brief = useQuery(getAppointmentBriefOptions({ path }));
  const synopsis = useQuery({
    ...getAppointmentSynopsisOptions({ path }),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  return (
    <Box className="brief-panel" data-testid="brief-panel">
      <Stack className="main">
        {appointment.triageNote && (
          <DetailPanel title="Triage" testId="appointment-triage-note">
            <Typography variant="body1" className="triage" data-testid="brief-triage">
              {appointment.triageNote}
            </Typography>
          </DetailPanel>
        )}
        <HistorySummary
          lines={synopsis.data?.lines}
          isPending={synopsis.isPending}
          isError={synopsis.isError}
          onRetry={() => void synopsis.refetch()}
        />
        <DetailPanel title="Last records" className="records">
          {brief.isPending && <LoadingState label="Preparing brief" />}
          {brief.isError && (
            <ErrorState message="The brief could not be loaded." onRetry={() => void brief.refetch()} />
          )}
          {brief.data &&
            (brief.data.lastRecords.length === 0 ? (
              <EmptyState message="No records" />
            ) : (
              <RecordList records={brief.data.lastRecords} itemTestId="brief-record" testId="brief-records" />
            ))}
        </DetailPanel>
      </Stack>
      <Stack className="side">
        <DetailPanel title="Weight">
          {brief.data &&
            (brief.data.lastWeight ? (
              <Stack className="weight" data-testid="brief-weight">
                <Stack direction="row" className="weight-value">
                  <Typography variant="h5" component="p">
                    {formatKg(brief.data.lastWeight.kg)}
                  </Typography>
                  {brief.data.lastWeight.trend === 'up' && <TrendingUpIcon className="muted" />}
                  {brief.data.lastWeight.trend === 'down' && <TrendingDownIcon className="muted" />}
                  {brief.data.lastWeight.trend === 'stable' && <TrendingFlatIcon className="muted" />}
                </Stack>
                <Typography variant="body2" className="muted">
                  {brief.data.lastWeight.deltaKg !== null && (
                    <Box component="span" data-testid="brief-weight-delta">
                      {signed(brief.data.lastWeight.deltaKg)} since the previous weighing ·{' '}
                    </Box>
                  )}
                  {formatDate(brief.data.lastWeight.occurredAt)}
                </Typography>
              </Stack>
            ) : (
              <EmptyState message="No weights recorded" />
            ))}
        </DetailPanel>
        <DetailPanel title="Vaccinations due">
          {brief.data &&
            (brief.data.dueVaccinations.length === 0 ? (
              <EmptyState message="None due" testId="brief-no-vaccinations" />
            ) : (
              <List disablePadding>
                {brief.data.dueVaccinations.map((vaccination) => (
                  <ListItem
                    key={vaccination.recordId}
                    disableGutters
                    className="vaccination"
                    data-testid="brief-vaccination"
                  >
                    <Typography variant="body1" className="vaccine">
                      {vaccination.vaccine}
                    </Typography>
                    <StatusDot
                      tone={vaccination.overdue ? 'error' : 'warning'}
                      label={`${vaccination.overdue ? 'Overdue since' : 'Due'} ${formatDate(vaccination.nextDueAt)}`}
                    />
                  </ListItem>
                ))}
              </List>
            ))}
        </DetailPanel>
      </Stack>
    </Box>
  );
}

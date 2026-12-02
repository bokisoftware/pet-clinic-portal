import { AiBadge } from '../../../../../components/ui/AiBadge';
import { useAiFeature } from '../../../../../hooks/useAiFeature';
import './BriefPanel.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import { formatDate, formatKg } from '../../../../../utils/format';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { HistorySummary } from '../../../components/HistorySummary';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { DetailPanel } from '../../../components/DetailPanel';
import { RecordList } from '../../../components/RecordList';
import { useQuery } from '@tanstack/react-query';
import {
  getAppointmentBriefOptions,
  getAppointmentSynopsisOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';

import { DotList } from '../../../../../components/ui/DotList/DotList';
import type { Appointment } from '../../../../../api/generated';
import { signOf } from '../../../../../utils/format';

function signed(kg: number): string {
  return `${signOf(kg)}${formatKg(Math.abs(kg))}`;
}

export type Props = { appointment: Appointment };

export function BriefPanel({ appointment }: Props) {
  const path = { id: appointment.id };
  const brief = useQuery(getAppointmentBriefOptions({ path }));
  const summaryOn = useAiFeature('patient_summary');
  const synopsis = useQuery({
    ...getAppointmentSynopsisOptions({ path }),
    enabled: summaryOn,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  return (
    <Box className="brief-panel" data-testid="brief-panel">
      <Stack className="main">
        {appointment.triageNote && (
          <DetailPanel
            title="Triage"
            action={<AiBadge feature="booking_triage" />}
            testId="appointment-triage-note"
          >
            <Typography variant="body1" className="triage" data-testid="brief-triage">
              {appointment.triageNote}
            </Typography>
          </DetailPanel>
        )}
        {summaryOn && (
          <HistorySummary
            lines={synopsis.data?.lines}
            isPending={synopsis.isPending}
            isError={synopsis.isError}
            onRetry={() => void synopsis.refetch()}
          />
        )}
        <DetailPanel title="Last records" className="records">
          <QueryView
            query={brief}
            loading="Preparing brief"
            error="The brief could not be loaded."
            isEmpty={(loaded) => loaded.lastRecords.length === 0}
            empty={<EmptyState message="No records" />}
          >
            {(loaded) => (
              <RecordList records={loaded.lastRecords} itemTestId="brief-record" testId="brief-records" />
            )}
          </QueryView>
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
                <Typography variant="body2" component="div" className="muted">
                  <DotList
                    items={[
                      brief.data.lastWeight.deltaKg !== null && (
                        <Box component="span" data-testid="brief-weight-delta">
                          {signed(brief.data.lastWeight.deltaKg)} since the previous weighing
                        </Box>
                      ),
                      formatDate(brief.data.lastWeight.occurredAt),
                    ]}
                  />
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
                    <Typography variant="body2" className="vaccine">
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

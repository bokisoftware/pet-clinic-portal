import { AiBadge } from '../../../../../../components/ui/AiBadge';
import './BriefingPanel.css';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import RefreshIcon from '@mui/icons-material/Refresh';
import { getClinicBriefing } from '../../../../../../api/generated';
import { ErrorState } from '../../../../../../components/ui/ErrorState';
import { StatusDot } from '../../../../../../components/ui/StatusDot';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getClinicBriefingOptions,
  getClinicBriefingQueryKey,
} from '../../../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH, NO_REFRESH } from '../../../../../../api/queryClient';
import type { Briefing } from '../../../../../../api/generated';

const TONE = { good: 'success', watch: 'warning', bad: 'error' } as const;

function factLine(briefing: Briefing, ids: string[]): string {
  return ids
    .map((id) => briefing.facts.find((fact) => fact.id === id))
    .filter((fact) => fact !== undefined)
    .map((fact) => `${fact.label}: ${fact.value}`)
    .join(' · ');
}

export type Props = { clinicId: string };

export function BriefingPanel({ clinicId }: Props) {
  const queryClient = useQueryClient();
  const path = { id: clinicId };
  const query = useQuery({
    ...getClinicBriefingOptions({ path }),
    staleTime: 10 * 60 * 1000,
    meta: MANUAL_REFRESH,
  });
  const refresh = useMutation({
    mutationFn: async () => (await getClinicBriefing({ path, query: { refresh: true } })).data,
    meta: NO_REFRESH,
    onSuccess: (fresh) => queryClient.setQueryData(getClinicBriefingQueryKey({ path }), fresh),
  });
  const briefing = query.data;
  return (
    <Paper variant="outlined" component="section" className="briefing-panel" data-testid="briefing-panel">
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2" className="title">
          Briefing <AiBadge feature="briefing" />
        </Typography>
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={() => refresh.mutate()}
          disabled={refresh.isPending || query.isPending}
          data-testid="briefing-refresh"
        >
          Rewrite
        </Button>
      </Stack>
      {(query.isPending || refresh.isPending) && (
        <Stack className="loading" data-testid="briefing-loading">
          <Skeleton variant="text" width="70%" />
          <Skeleton variant="text" />
          <Skeleton variant="text" />
        </Stack>
      )}
      {query.isError && (
        <ErrorState
          message="The briefing could not be written. Try again."
          onRetry={() => void query.refetch()}
        />
      )}
      {briefing && !refresh.isPending && (
        <>
          {briefing.items.length === 0 && (
            <Typography variant="body2" className="headline" data-testid="briefing-headline">
              {briefing.headline}
            </Typography>
          )}
          <List disablePadding className="items">
            {briefing.items.map((item) => (
              <Tooltip key={item.text} title={factLine(briefing, item.facts)} placement="bottom-start">
                <ListItem disableGutters className="item" data-testid="briefing-item" data-tone={item.tone}>
                  <StatusDot label="" tone={TONE[item.tone]} className="dot" />
                  <Typography variant="body2">{item.text}</Typography>
                </ListItem>
              </Tooltip>
            ))}
          </List>
        </>
      )}
    </Paper>
  );
}

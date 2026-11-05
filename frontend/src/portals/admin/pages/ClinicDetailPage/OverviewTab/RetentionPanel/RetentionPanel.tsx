import './RetentionPanel.css';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { formatDate } from '../../../../../../lib/format';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../../components/ui/LoadingState';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import {
  getClinicRetentionOptions,
  listPatientsOptions,
} from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './RetentionPanel.types';
import { SHOWN } from './RetentionPanel.constants';

export function RetentionPanel({ clinicId }: Props) {
  const retention = useQuery(getClinicRetentionOptions({ path: { clinic_id: clinicId } }));
  const patients = useQuery(listPatientsOptions({ query: { clinicId, includeArchived: true } }));
  const petsById = new Map((patients.data ?? []).map((row) => [row.pet.id, row]));
  const data = retention.data;
  return (
    <OverviewPanel
      className="retention-panel"
      title="Lapsed clients"
      aside={
        data && data.lapsedRate !== null
          ? `${data.lapsedClients} of ${data.activeClients + data.lapsedClients}`
          : undefined
      }
      testId="retention-panel"
    >
      {retention.isPending && <LoadingState label="Loading clients" />}
      {retention.isError && (
        <ErrorState message="Clients could not be loaded." onRetry={() => void retention.refetch()} />
      )}
      {data && data.lapsed.length === 0 && <EmptyState message="No lapsed clients." />}
      {data && data.lapsed.length > 0 && (
        <List disablePadding className="clients">
          {data.lapsed.slice(0, SHOWN).map((client) => {
            const pets = client.petIds.map((id) => petsById.get(id)).filter((row) => row !== undefined);
            const owner = pets[0]?.owner;
            return (
              <ListItem
                key={client.ownerUserId}
                disableGutters
                className="client"
                data-testid="lapsed-client"
              >
                <Stack className="who">
                  <Typography variant="body2" className="name">
                    {owner?.displayName ?? 'Client'}
                  </Typography>
                  <Typography variant="caption" className="muted">
                    {pets.map((row) => row.pet.name).join(', ')}
                    {owner && (
                      <>
                        {' · '}
                        <Link href={`tel:${owner.phone.replace(/\s+/g, '')}`}>{owner.phone}</Link>
                      </>
                    )}
                  </Typography>
                </Stack>
                <Typography variant="caption" className="muted when">
                  {formatDate(client.lastVisitAt)}
                </Typography>
              </ListItem>
            );
          })}
        </List>
      )}
      {data && data.lapsed.length > SHOWN && (
        <Link component={RouterLink} to="?tab=patients" variant="body2">
          {data.lapsed.length - SHOWN} more
        </Link>
      )}
    </OverviewPanel>
  );
}

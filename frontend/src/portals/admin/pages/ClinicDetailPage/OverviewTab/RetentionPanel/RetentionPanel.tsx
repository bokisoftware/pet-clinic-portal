import './RetentionPanel.css';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { formatDate } from '../../../../../../lib/format';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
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
  const summary = retention.data;
  return (
    <OverviewPanel
      className="retention-panel"
      title="Lapsed owners"
      aside={
        summary && summary.lapsedRate !== null
          ? `${summary.lapsedClients} of ${summary.activeClients + summary.lapsedClients}`
          : undefined
      }
      testId="retention-panel"
    >
      <QueryView
        query={retention}
        loading="Loading clients"
        error="Clients could not be loaded."
        isEmpty={(loaded) => loaded.lapsed.length === 0}
        empty={<EmptyState message="No lapsed clients." />}
      >
        {(loaded) => (
          <>
            <List disablePadding className="clients">
              {loaded.lapsed.slice(0, SHOWN).map((client) => {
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
                        {owner?.phone && (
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
            {loaded.lapsed.length > SHOWN && (
              <Link component={RouterLink} to="?tab=patients" variant="body2">
                {loaded.lapsed.length - SHOWN} more
              </Link>
            )}
          </>
        )}
      </QueryView>
    </OverviewPanel>
  );
}

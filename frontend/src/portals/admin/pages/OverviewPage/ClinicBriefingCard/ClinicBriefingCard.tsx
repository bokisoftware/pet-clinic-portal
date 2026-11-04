import './ClinicBriefingCard.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import type { Clinic } from '../../../../../api/generated/portal';
import { StatusDot } from '../../../../../components/StatusDot';
import { toShortId } from '../../../../../lib/ids';
import { useQuery } from '@tanstack/react-query';
import { getClinicBriefingOptions } from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';

const TONE = { good: 'success', watch: 'warning', bad: 'error' } as const;

type Props = { clinic: Clinic };

export function ClinicBriefingCard({ clinic }: Props) {
  const query = useQuery({
    ...getClinicBriefingOptions({ path: { id: clinic.id } }),
    staleTime: 10 * 60 * 1000,
    meta: MANUAL_REFRESH,
  });
  const briefing = query.data;
  return (
    <Card className="clinic-briefing-card" data-testid="clinic-briefing-card">
      <CardActionArea component={RouterLink} to={`/admin/clinics/${toShortId(clinic.id)}`} className="area">
        <Typography variant="subtitle1" component="h2" className="name">
          {clinic.name}
        </Typography>
        {query.isPending && (
          <Stack>
            <Skeleton variant="text" />
            <Skeleton variant="text" width="80%" />
          </Stack>
        )}
        {query.isError && (
          <Typography variant="body2" className="muted">
            No briefing right now.
          </Typography>
        )}
        {briefing && (
          <>
            <Typography variant="body2" className="headline">
              {briefing.headline}
            </Typography>
            <Stack className="facts">
              {briefing.facts.slice(0, 4).map((fact) => (
                <Stack direction="row" key={fact.id} className="fact">
                  <StatusDot label={fact.label} tone={TONE[fact.tone]} />
                  <Typography variant="body2" className="value">
                    {fact.value}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </>
        )}
      </CardActionArea>
    </Card>
  );
}

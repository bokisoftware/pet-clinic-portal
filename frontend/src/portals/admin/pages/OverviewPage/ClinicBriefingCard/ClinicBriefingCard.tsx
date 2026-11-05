import './ClinicBriefingCard.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { useQuery } from '@tanstack/react-query';
import { getClinicBriefingOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';
import type { Props } from './ClinicBriefingCard.types';
import { TONE } from './ClinicBriefingCard.constants';
import { adminPath } from '../../../../../app/paths';

export function ClinicBriefingCard({ clinic }: Props) {
  const query = useQuery({
    ...getClinicBriefingOptions({ path: { id: clinic.id } }),
    staleTime: 10 * 60 * 1000,
    meta: MANUAL_REFRESH,
  });
  const briefing = query.data;
  return (
    <Card className="clinic-briefing-card" data-testid="clinic-briefing-card">
      <CardActionArea component={RouterLink} to={adminPath.clinic(clinic.id)} className="area">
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

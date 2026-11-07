import './DashboardSkeleton.css';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import { CHART_SKELETONS, TILE_SKELETONS } from '../DashboardView.constants';
import type { Props } from './DashboardSkeleton.types';

export function DashboardSkeleton({ part }: Props) {
  if (part === 'charts')
    return (
      <Box className="dashboard-skeleton charts" aria-busy="true">
        {Array.from({ length: CHART_SKELETONS }, (_, index) => (
          <Paper key={index} variant="outlined" className="skeleton-chart">
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="rounded" height={180} />
          </Paper>
        ))}
      </Box>
    );
  return (
    <Box className="dashboard-skeleton tiles" data-testid="analytics-dashboard-loading" aria-busy="true">
      {Array.from({ length: TILE_SKELETONS }, (_, index) => (
        <Paper key={index} variant="outlined" className="skeleton-tile">
          <Skeleton variant="text" width="60%" />
          <Skeleton variant="text" width="45%" height={36} />
          <Skeleton variant="text" width="70%" />
        </Paper>
      ))}
    </Box>
  );
}

import './WeightVerdict.css';
import Box from '@mui/material/Box';
import type { WeightTrendResponse } from '../../../../api/generated/insights';
import { StatusDot } from '../../../../components/StatusDot';

type Props = { trend: WeightTrendResponse };

const VERDICT_LABEL = { stable: 'Stable', gaining: 'Gaining', losing: 'Losing' } as const;

export function WeightVerdict({ trend }: Props) {
  if (!trend.verdict) return null;
  return (
    <Box className="weight-verdict" data-testid="weight-verdict">
      <StatusDot
        label={trend.anomaly ? 'Off trend' : VERDICT_LABEL[trend.verdict]}
        tone={trend.anomaly ? 'warning' : trend.verdict === 'stable' ? 'success' : 'neutral'}
      />
    </Box>
  );
}

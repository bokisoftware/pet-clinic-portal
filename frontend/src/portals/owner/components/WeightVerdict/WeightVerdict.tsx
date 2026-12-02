import './WeightVerdict.css';
import Box from '@mui/material/Box';
import { StatusDot } from '../../../../components/ui/StatusDot';
import type { WeightTrendResponse } from '../../../../api/generated';
import type { WeightVerdict as Verdict } from '../../../../api/generated';
import type { Tone } from '../../../../utils/status';

const VERDICT_LABEL = { stable: 'Stable', gaining: 'Gaining', losing: 'Losing' } as const;

function verdictTone(anomaly: boolean, verdict: Verdict): Tone {
  if (anomaly) return 'warning';
  return verdict === 'stable' ? 'success' : 'neutral';
}

function unusualLabel({ lastKg, expectedKg }: Pick<WeightTrendResponse, 'lastKg' | 'expectedKg'>): string {
  if (lastKg === null || expectedKg === null) return 'Unusual change';
  return lastKg > expectedKg ? 'Heavier than usual' : 'Lighter than usual';
}

export type Props = { trend: WeightTrendResponse };

export function WeightVerdict({ trend }: Props) {
  if (!trend.verdict) return null;
  return (
    <Box className="weight-verdict" data-testid="weight-verdict">
      <StatusDot
        label={trend.anomaly ? unusualLabel(trend) : VERDICT_LABEL[trend.verdict]}
        tone={verdictTone(trend.anomaly, trend.verdict)}
      />
    </Box>
  );
}

import './WeightVerdict.css';
import Box from '@mui/material/Box';
import { StatusDot } from '../../../../components/ui/StatusDot';
import type { Props } from './WeightVerdict.types';
import { VERDICT_LABEL } from './WeightVerdict.constants';
import { unusualLabel, verdictTone } from './WeightVerdict.helpers';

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

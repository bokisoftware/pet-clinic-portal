import './TrendSummary.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatKg } from '../../../../../../utils/format';
import { StatusDot } from '../../../../../../components/ui/StatusDot';
import { VERDICT_LABEL } from '../WeightTrendChart';
import { formatSlope } from '../WeightTrendChart.helpers';
import type { WeightTrendResponse } from '../../../../../../api/generated';

export type Props = { trend: WeightTrendResponse };

export function TrendSummary({ trend }: Props) {
  const last = trend.history.at(-1);
  return (
    <Stack direction="row" className="trend-summary">
      <Typography variant="h5" component="p" className="latest" data-testid="weight-latest">
        {last ? formatKg(last.kg) : ''}
      </Typography>
      {trend.slopeKgPerMonth !== null && trend.verdict && !trend.anomaly && (
        <Typography variant="body2" className="muted" data-testid="weight-slope">
          {VERDICT_LABEL[trend.verdict]} · {formatSlope(trend.slopeKgPerMonth)}
        </Typography>
      )}
      {trend.anomaly && trend.expectedKg !== null && (
        <StatusDot
          tone="error"
          label={`Off trend, expected ${formatKg(trend.expectedKg)}`}
          testId="weight-anomaly"
        />
      )}
    </Stack>
  );
}

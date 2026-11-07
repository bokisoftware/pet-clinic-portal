import './TrendTip.css';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { formatKg } from '../../../../../../lib/format';
import { cssVars } from '../../../../../../lib/cssVars';
import { formatDay } from '../WeightTrendChart.helpers';
import type { Props } from './TrendTip.types';

export function TrendTip({ point, plot, width }: Props) {
  const left = plot.x(point.time);
  return (
    <Paper
      elevation={3}
      className={clsx('trend-tip', left > width / 2 && 'left')}
      ref={cssVars({ '--tip-x': `${left}px`, '--tip-y': `${plot.y(point.kg)}px` })}
    >
      <Typography variant="body2" className="tip-value">
        {formatKg(point.kg)}
      </Typography>
      <Typography variant="caption" className="muted">
        {point.projected ? `Projected · ${formatDay(point.time)}` : formatDay(point.time)}
      </Typography>
    </Paper>
  );
}

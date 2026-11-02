import './KpiTile.css';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import clsx from 'clsx';
import type { AnalyticsKpi } from '../../../../../api/types';
import { changeTone, formatChange, formatKpiValue } from '../dashboardFormat';

type Props = { kpi: AnalyticsKpi; periodLabel: string; highlighted: boolean };

export function KpiTile({ kpi, periodLabel, highlighted }: Props) {
  const change = formatChange(kpi);
  const tone = changeTone(kpi);
  return (
    <Paper
      variant="outlined"
      className={clsx('kpi-tile', highlighted && 'highlighted')}
      data-figure={kpi.id}
      data-testid={`kpi-${kpi.id}`}
    >
      <Stack className="head">
        <Typography variant="body2" component="h3" className="label">
          {kpi.label}
        </Typography>
        {kpi.platformWide && (
          <Typography variant="caption" className="scope">
            All clinics
          </Typography>
        )}
      </Stack>
      <Typography className="value" data-testid={`kpi-${kpi.id}-value`}>
        {formatKpiValue(kpi)}
      </Typography>
      <Stack direction="row" className="change" data-testid={`kpi-${kpi.id}-change`}>
        {change && (
          <Typography variant="body2" component="span" className={clsx('delta', tone)}>
            {kpi.change !== null && kpi.change > 0 && <ArrowUpwardIcon fontSize="inherit" />}
            {kpi.change !== null && kpi.change < 0 && <ArrowDownwardIcon fontSize="inherit" />}
            {change}
          </Typography>
        )}
        <Typography variant="body2" component="span" className="previous">
          {kpi.previous === null || kpi.change === null
            ? `No comparison with the ${periodLabel} before`
            : `vs ${formatKpiValue(kpi, kpi.previous)}`}
        </Typography>
      </Stack>
    </Paper>
  );
}

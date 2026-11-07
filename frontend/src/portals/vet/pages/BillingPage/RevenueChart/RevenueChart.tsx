import './RevenueChart.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { formatCents } from '../../../../../lib/format';
import { cssVars } from '../../../../../lib/cssVars';
import type { Props } from './RevenueChart.types';
import { monthLabel } from './RevenueChart.helpers';

export function RevenueChart({ months, currency }: Props) {
  const max = Math.max(1, ...months.flatMap((month) => [month.issuedCents, month.paidCents]));
  return (
    <Stack
      direction="row"
      className="revenue-chart"
      role="img"
      aria-label="Issued and paid revenue per month"
    >
      {months.map((month) => (
        <Tooltip
          key={month.month}
          title={`${monthLabel(month.month)}: ${formatCents(month.issuedCents, currency)} issued, ${formatCents(month.paidCents, currency)} paid`}
        >
          <Stack className="month">
            <Box className="bars">
              <Box
                className="bar issued"
                ref={cssVars({ '--share': `${(month.issuedCents / max) * 100}%` })}
              />
              <Box className="bar paid" ref={cssVars({ '--share': `${(month.paidCents / max) * 100}%` })} />
            </Box>
            <Typography variant="caption" className="label">
              {monthLabel(month.month)}
            </Typography>
          </Stack>
        </Tooltip>
      ))}
    </Stack>
  );
}

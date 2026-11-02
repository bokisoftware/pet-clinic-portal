import './RevenueChart.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { formatCents } from '../../../../../api/billing';
import { cssVars } from '../../../../../lib/cssVars';

export type RevenueMonth = { month: string; issuedCents: number; paidCents: number };

type Props = { months: RevenueMonth[]; currency: string };

function monthLabel(month: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short' }).format(new Date(`${month}-15T12:00:00Z`));
}

export function RevenueChart({ months, currency }: Props) {
  const max = Math.max(1, ...months.flatMap((m) => [m.issuedCents, m.paidCents]));
  return (
    <Stack
      direction="row"
      className="revenue-chart"
      role="img"
      aria-label="Issued and paid revenue per month"
    >
      {months.map((m) => (
        <Tooltip
          key={m.month}
          title={`${monthLabel(m.month)}: ${formatCents(m.issuedCents, currency)} issued, ${formatCents(m.paidCents, currency)} paid`}
        >
          <Stack className="month">
            <Box className="bars">
              <Box className="bar issued" ref={cssVars({ '--share': `${(m.issuedCents / max) * 100}%` })} />
              <Box className="bar paid" ref={cssVars({ '--share': `${(m.paidCents / max) * 100}%` })} />
            </Box>
            <Typography variant="caption" className="label">
              {monthLabel(m.month)}
            </Typography>
          </Stack>
        </Tooltip>
      ))}
    </Stack>
  );
}

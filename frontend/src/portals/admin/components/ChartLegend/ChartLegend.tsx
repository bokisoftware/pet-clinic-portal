import './ChartLegend.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';

export type LegendItem = { label: string; swatch: string };

type Props = { items: LegendItem[] };

export function ChartLegend({ items }: Props) {
  return (
    <Stack direction="row" className="chart-legend">
      {items.map((item) => (
        <Stack direction="row" key={item.label} className="item">
          <Box component="span" className={clsx('swatch', item.swatch)} />
          <Typography variant="body2" component="span" className="label">
            {item.label}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}

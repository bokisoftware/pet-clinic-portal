import './TrendLegend.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import type { TrendPartProps } from '../WeightTrendChart.types';

export function TrendLegend({ plot }: TrendPartProps) {
  return (
    <Stack direction="row" className="trend-legend" component="ul" aria-label="Legend">
      <Box component="li" className="key measured-key">
        Measured
      </Box>
      {plot.hasTrend && (
        <Box component="li" className="key trend-key">
          Trend
        </Box>
      )}
      {plot.hasProjection && (
        <Box component="li" className="key projection-key">
          Next 90 days
        </Box>
      )}
    </Stack>
  );
}

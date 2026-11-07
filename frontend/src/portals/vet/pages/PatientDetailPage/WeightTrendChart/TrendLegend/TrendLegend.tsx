import './TrendLegend.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import type { TrendPartProps } from '../WeightTrendChart.types';

export function TrendLegend({ trend, plot }: TrendPartProps) {
  return (
    <Stack direction="row" className="trend-legend" component="ul" aria-label="Legend">
      <Box component="li" className="key measured-key">
        Measured
      </Box>
      {plot.trendLine.length > 0 && (
        <Box component="li" className="key trend-key">
          Trend
        </Box>
      )}
      {plot.projection.length > 1 && (
        <Box component="li" className="key projection-key">
          Next 90 days
        </Box>
      )}
      {trend.anomaly && (
        <Box component="li" className="key expected-key">
          Expected
        </Box>
      )}
    </Stack>
  );
}

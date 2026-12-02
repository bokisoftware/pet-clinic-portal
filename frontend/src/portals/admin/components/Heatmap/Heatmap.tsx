import './Heatmap.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { cssVars } from '../../../../lib/cssVars';
import { formatNumber } from '../../../../utils/format';

const LEGEND_STEPS = [0.15, 0.4, 0.65, 0.9];

type HeatCell = { row: number; column: number; count: number };

export type Props = {
  rows: { key: number; label: string; title: string }[];
  columns: { key: number; label: string }[];
  cells: HeatCell[];
  unit: string;
  label: string;
  testId: string;
};

export function Heatmap({ rows, columns, cells, unit, label, testId }: Props) {
  const counts = new Map(cells.map((cell) => [`${cell.row}:${cell.column}`, cell.count]));
  const max = Math.max(0, ...cells.map((cell) => cell.count));
  const level = (count: number) => (max === 0 || count === 0 ? 0 : 0.12 + (count / max) * 0.88);

  return (
    <Stack className="heatmap" data-testid={testId}>
      <Box className="scroll">
        <Box
          className="grid"
          role="img"
          aria-label={label}
          ref={cssVars({ '--columns': String(columns.length) })}
        >
          <Box className="corner" />
          {columns.map((column) => (
            <Typography key={column.key} variant="caption" className="column-label">
              {column.label}
            </Typography>
          ))}
          {rows.map((row) => (
            <Box key={row.key} className="row">
              <Typography variant="caption" className="row-label">
                {row.label}
              </Typography>
              {columns.map((column) => {
                const count = counts.get(`${row.key}:${column.key}`) ?? 0;
                return (
                  <Tooltip
                    key={column.key}
                    placement="top"
                    title={
                      <Stack>
                        <Typography variant="caption" className="tooltip-value">
                          {formatNumber(count)} {unit}
                        </Typography>
                        <Typography variant="caption">
                          {row.title}, {column.label}
                        </Typography>
                      </Stack>
                    }
                  >
                    <Box
                      className="cell"
                      tabIndex={0}
                      data-count={count}
                      ref={cssVars({ '--level': level(count).toFixed(3) })}
                    />
                  </Tooltip>
                );
              })}
            </Box>
          ))}
        </Box>
      </Box>
      <Stack direction="row" className="legend">
        <Typography variant="caption" className="legend-label">
          Fewer
        </Typography>
        {LEGEND_STEPS.map((step) => (
          <Box key={step} className="swatch" ref={cssVars({ '--level': String(step) })} />
        ))}
        <Typography variant="caption" className="legend-label">
          More
        </Typography>
      </Stack>
    </Stack>
  );
}

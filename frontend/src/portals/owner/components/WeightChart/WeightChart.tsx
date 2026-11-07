import './WeightChart.css';
import { useElementWidth } from '../../../../lib/useElementWidth';
import { useState, type PointerEvent } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatKg } from '../../lib/weights';
import { formatDayMonth } from '../../lib/dates';
import type { Props } from './WeightChart.types';
import { HEIGHT, PAD } from './WeightChart.constants';
import { changeSince, weightPlot } from './WeightChart.helpers';
import { formatInstant } from '../../../../lib/format';
import { nearestIndex, pointerX } from '../../../../lib/chartScale';

export function WeightChart({ points }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [hovered, setHovered] = useState<number | null>(null);
  const latest = points.at(-1);
  const previous = points.at(-2);

  const { ticks, y, coords, line, area, bottom } = weightPlot(points, width);
  const shown = hovered ?? points.length - 1;
  const shownPoint = points[shown];
  const shownCoord = coords[shown];

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    setHovered(
      nearestIndex(
        coords.map((coord) => coord.x),
        pointerX(event),
      ),
    );
  }

  return (
    <Stack className="weight-chart" data-testid="weight-chart">
      <Stack direction="row" className="summary">
        <Typography variant="h5" component="p" className="value" data-testid="weight-latest">
          {shownPoint ? formatKg(shownPoint.kg) : ''}
        </Typography>
        <Typography variant="body2" className="muted">
          {hovered !== null && shownPoint ? formatDayMonth(shownPoint.at) : changeSince(latest, previous)}
        </Typography>
      </Stack>
      <Box ref={ref} className="plot">
        {width > 0 && points.length > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label="Weight over time"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHovered(null)}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
                <text className="tick" x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
                  {Number(tick.toFixed(1))}
                </text>
              </g>
            ))}
            <text className="tick" x={PAD.left} y={HEIGHT - 6} textAnchor="start">
              {formatInstant(points[0]?.at ?? '', 'monthYear')}
            </text>
            {points.length > 1 && (
              <text className="tick" x={width - PAD.right} y={HEIGHT - 6} textAnchor="end">
                {formatInstant(points.at(-1)?.at ?? '', 'monthYear')}
              </text>
            )}
            {area && <path className="area" d={area} />}
            <path className="line" d={line} />
            {coords.map((coord, index) => (
              <circle key={points[index]?.at} className="point" cx={coord.x} cy={coord.y} r={2.5} />
            ))}
            {shownCoord && (
              <>
                <line className="cursor" x1={shownCoord.x} x2={shownCoord.x} y1={PAD.top} y2={bottom} />
                <circle className="focus" cx={shownCoord.x} cy={shownCoord.y} r={5} />
              </>
            )}
          </svg>
        )}
      </Box>
    </Stack>
  );
}

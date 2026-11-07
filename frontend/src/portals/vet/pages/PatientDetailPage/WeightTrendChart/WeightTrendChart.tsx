import './WeightTrendChart.css';
import { useElementWidth } from '../../../../../lib/useElementWidth';
import { useState, type PointerEvent } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';
import { nearestIndex, pointerX } from '../../../../../lib/chartScale';
import type { Props } from './WeightTrendChart.types';
import { HEIGHT, PAD } from './WeightTrendChart.constants';
import { tickAnchor, trendPlot } from './WeightTrendChart.helpers';
import { formatInstant } from '../../../../../lib/format';
import { TrendLegend } from './TrendLegend';
import { TrendSummary } from './TrendSummary';
import { TrendTip } from './TrendTip';

export function WeightTrendChart({ trend }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [hovered, setHovered] = useState<number | null>(null);
  const plot = trendPlot(trend, width);
  const { history, projection, anchor, trendLine, hoverable, ticks, timeTicks, x, y, path, bottom } = plot;
  const last = history.at(-1);
  const shown = hovered === null ? null : hoverable[hovered];
  const anomalyAt = trend.anomaly ? history.length - 1 : -1;

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    setHovered(
      nearestIndex(
        hoverable.map((point) => x(point.time)),
        pointerX(event),
      ),
    );
  }

  return (
    <Stack className="weight-trend-chart" data-testid="weight-trend-chart">
      <TrendSummary trend={trend} />
      <Box ref={ref} className="plot">
        {width > 0 && last && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label="Weight history with trend and projection"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHovered(null)}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
                <text className="tick" x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
                  {Number(tick.toFixed(2))}
                </text>
              </g>
            ))}
            {timeTicks.map((time, index) => (
              <text
                key={time}
                className="tick"
                x={x(time)}
                y={HEIGHT - 8}
                textAnchor={tickAnchor(index, timeTicks.length)}
              >
                {formatInstant(time, 'monthYear')}
              </text>
            ))}
            {anchor && (
              <line className="now" x1={x(anchor.time)} x2={x(anchor.time)} y1={PAD.top} y2={bottom} />
            )}
            {trendLine.length > 0 && <path className="trend" d={path(trendLine)} />}
            {projection.length > 1 && <path className="projection" d={path(projection)} />}
            <path className="measured" d={path(history)} />
            {history.map((point, index) => (
              <circle
                key={point.time}
                className={clsx('point', index === anomalyAt && 'anomaly')}
                cx={x(point.time)}
                cy={y(point.kg)}
                r={index === anomalyAt ? 5 : 3}
              />
            ))}
            {trend.anomaly && trend.expectedKg !== null && (
              <circle className="expected" cx={x(last.time)} cy={y(trend.expectedKg)} r={4} />
            )}
            {shown && (
              <>
                <line className="cursor" x1={x(shown.time)} x2={x(shown.time)} y1={PAD.top} y2={bottom} />
                <circle
                  className={clsx('focus', shown.projected && 'projected')}
                  cx={x(shown.time)}
                  cy={y(shown.kg)}
                  r={5}
                />
              </>
            )}
          </svg>
        )}
        {shown && <TrendTip point={shown} plot={plot} width={width} />}
      </Box>
      <TrendLegend trend={trend} plot={plot} />
    </Stack>
  );
}

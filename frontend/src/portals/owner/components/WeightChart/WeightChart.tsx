import './WeightChart.css';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatKg, formatKgChange, type WeightPoint } from '../../lib/weights';
import { formatDayMonth } from '../../lib/dates';

type Props = { points: WeightPoint[] };

const HEIGHT = 168;
const PAD = { top: 16, right: 12, bottom: 26, left: 40 };

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function WeightChart({ points }: Props) {
  const { ref, width } = useWidth();
  const [hovered, setHovered] = useState<number | null>(null);
  const latest = points.at(-1);
  const previous = points.at(-2);

  const kgs = points.map((point) => point.kg);
  const rawMin = Math.min(...kgs);
  const rawMax = Math.max(...kgs);
  const spread = Math.max(rawMax - rawMin, 1);
  const min = Math.floor((rawMin - spread * 0.15) * 2) / 2;
  const max = Math.ceil((rawMax + spread * 0.15) * 2) / 2;
  const times = points.map((point) => Date.parse(point.at));
  const first = times[0] ?? 0;
  const last = times.at(-1) ?? 1;
  const innerWidth = Math.max(width - PAD.left - PAD.right, 1);
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;

  const x = (time: number) =>
    PAD.left + (last === first ? innerWidth / 2 : ((time - first) / (last - first)) * innerWidth);
  const y = (kg: number) => PAD.top + (1 - (kg - min) / (max - min)) * innerHeight;
  const coords = points.map((point, index) => ({ x: x(times[index] ?? 0), y: y(point.kg) }));
  const line = coords
    .map((c, index) => `${index === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');
  const area =
    coords.length > 1
      ? `${line} L${coords.at(-1)?.x ?? 0},${PAD.top + innerHeight} L${coords[0]?.x ?? 0},${PAD.top + innerHeight} Z`
      : '';
  const shown = hovered ?? points.length - 1;
  const shownPoint = points[shown];
  const shownCoord = coords[shown];

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const pointerX = event.clientX - box.left;
    let nearest = 0;
    coords.forEach((c, index) => {
      if (Math.abs(c.x - pointerX) < Math.abs((coords[nearest]?.x ?? 0) - pointerX)) nearest = index;
    });
    setHovered(nearest);
  }

  return (
    <Stack className="weight-chart" data-testid="weight-chart">
      <Stack direction="row" className="summary">
        <Typography variant="h5" component="p" className="value" data-testid="weight-latest">
          {shownPoint ? formatKg(shownPoint.kg) : ''}
        </Typography>
        <Typography variant="body2" className="muted">
          {hovered !== null && shownPoint
            ? formatDayMonth(shownPoint.at)
            : latest && previous
              ? `${formatKgChange(latest.kg - previous.kg)} since ${formatDayMonth(previous.at)}`
              : ''}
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
            {[min, (min + max) / 2, max].map((tick) => (
              <g key={tick}>
                <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
                <text className="tick" x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
                  {Number(tick.toFixed(1))}
                </text>
              </g>
            ))}
            <text className="tick" x={PAD.left} y={HEIGHT - 6} textAnchor="start">
              {formatShortDate(points[0]?.at ?? '')}
            </text>
            {points.length > 1 && (
              <text className="tick" x={width - PAD.right} y={HEIGHT - 6} textAnchor="end">
                {formatShortDate(points.at(-1)?.at ?? '')}
              </text>
            )}
            {area && <path className="area" d={area} />}
            <path className="line" d={line} />
            {coords.map((c, index) => (
              <circle key={points[index]?.at} className="point" cx={c.x} cy={c.y} r={2.5} />
            ))}
            {shownCoord && (
              <>
                <line
                  className="cursor"
                  x1={shownCoord.x}
                  x2={shownCoord.x}
                  y1={PAD.top}
                  y2={PAD.top + innerHeight}
                />
                <circle className="focus" cx={shownCoord.x} cy={shownCoord.y} r={5} />
              </>
            )}
          </svg>
        )}
      </Box>
    </Stack>
  );
}

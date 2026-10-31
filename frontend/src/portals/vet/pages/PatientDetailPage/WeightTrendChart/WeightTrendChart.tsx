import './WeightTrendChart.css'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import clsx from 'clsx'
import type { WeightTrend } from '../../../../../api/insights'
import { formatDate } from '../../../../../api/format'
import { StatusDot } from '../../../../../components/StatusDot'
import { cssVars } from '../../../../../lib/cssVars'

type Props = { trend: WeightTrend }

type PlotPoint = { time: number; kg: number; projected: boolean }

const HEIGHT = 200
const PAD = { top: 12, right: 12, bottom: 28, left: 44 }
const DAYS_PER_MONTH = 30.4375
const DAY_MS = 24 * 60 * 60 * 1000

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    setWidth(element.clientWidth)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return { ref, width }
}

const kgFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 1 })

function formatKg(kg: number): string {
  return `${kgFormat.format(kg)} kg`
}

function formatSlope(kgPerMonth: number): string {
  const sign = kgPerMonth > 0 ? '+' : kgPerMonth < 0 ? '−' : ''
  const size = Math.abs(kgPerMonth)
  const amount =
    size < 0.1
      ? `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(size * 1000)} g`
      : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(size)} kg`
  return `${sign}${amount} a month`
}

function formatDay(time: number): string {
  return formatDate(new Date(time).toISOString())
}

function formatMonth(time: number): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(time))
}

function niceStep(span: number): number {
  const raw = span / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const steps = [1, 2, 2.5, 5, 10].map((s) => s * magnitude)
  return steps.find((s) => s >= raw) ?? raw
}

const VERDICT_LABEL = { stable: 'Stable', gaining: 'Gaining', losing: 'Losing' } as const

export function WeightTrendChart({ trend }: Props) {
  const { ref, width } = useWidth()
  const [hovered, setHovered] = useState<number | null>(null)

  const history: PlotPoint[] = trend.history.map((p) => ({
    time: Date.parse(p.measuredAt),
    kg: p.kg,
    projected: false,
  }))
  const projection: PlotPoint[] = trend.projection.map((p) => ({
    time: Date.parse(p.measuredAt),
    kg: p.kg,
    projected: true,
  }))
  const anchor = projection[0]
  const first = history[0]
  const slopePerDay = trend.slopeKgPerMonth === null ? null : trend.slopeKgPerMonth / DAYS_PER_MONTH
  const trendLine =
    anchor && first && slopePerDay !== null
      ? [
          { time: first.time, kg: anchor.kg + slopePerDay * ((first.time - anchor.time) / DAY_MS) },
          { time: anchor.time, kg: anchor.kg },
        ]
      : []
  const hoverable = [...history, ...projection.slice(1)]

  const kgs = [...hoverable, ...trendLine].map((p) => p.kg)
  if (trend.expectedKg !== null) kgs.push(trend.expectedKg)
  const rawMin = Math.min(...kgs)
  const rawMax = Math.max(...kgs)
  const step = niceStep(Math.max(rawMax - rawMin, 0.4))
  const min = Math.floor((rawMin - step * 0.25) / step) * step
  const max = Math.ceil((rawMax + step * 0.25) / step) * step
  const ticks: number[] = []
  for (let tick = min; tick <= max + step / 2; tick += step) ticks.push(Number(tick.toFixed(3)))

  const times = hoverable.map((p) => p.time)
  const start = Math.min(...times)
  const end = Math.max(...times)
  const innerWidth = Math.max(width - PAD.left - PAD.right, 1)
  const innerHeight = HEIGHT - PAD.top - PAD.bottom
  const x = (time: number) =>
    PAD.left + (end === start ? innerWidth / 2 : ((time - start) / (end - start)) * innerWidth)
  const y = (kg: number) => PAD.top + (1 - (kg - min) / (max - min)) * innerHeight
  const path = (points: { time: number; kg: number }[]) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.time).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ')

  const tickCount = width < 480 ? 3 : 5
  const timeTicks =
    end === start
      ? [start]
      : Array.from({ length: tickCount }, (_, i) => start + ((end - start) * i) / (tickCount - 1))

  const last = history.at(-1)
  const shown = hovered === null ? null : hoverable[hovered]

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const pointerX = event.clientX - box.left
    let nearest = 0
    hoverable.forEach((p, index) => {
      const best = hoverable[nearest]
      if (best && Math.abs(x(p.time) - pointerX) < Math.abs(x(best.time) - pointerX)) nearest = index
    })
    setHovered(nearest)
  }

  return (
    <Stack className="weight-trend-chart" data-testid="weight-trend-chart">
      <Stack direction="row" className="summary">
        <Typography variant="h5" component="p" className="latest" data-testid="weight-latest">
          {last ? formatKg(last.kg) : ''}
        </Typography>
        {trend.slopeKgPerMonth !== null && trend.verdict && (
          <Typography variant="body2" className="muted" data-testid="weight-slope">
            {VERDICT_LABEL[trend.verdict]} · {formatSlope(trend.slopeKgPerMonth)}
          </Typography>
        )}
        {trend.anomaly && trend.expectedKg !== null && (
          <StatusDot
            tone="error"
            label={`Off trend, expected ${formatKg(trend.expectedKg)}`}
            testId="weight-anomaly"
          />
        )}
      </Stack>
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
                textAnchor={index === 0 ? 'start' : index === timeTicks.length - 1 ? 'end' : 'middle'}
              >
                {formatMonth(time)}
              </text>
            ))}
            {anchor && (
              <line
                className="now"
                x1={x(anchor.time)}
                x2={x(anchor.time)}
                y1={PAD.top}
                y2={PAD.top + innerHeight}
              />
            )}
            {trendLine.length > 0 && <path className="trend" d={path(trendLine)} />}
            {projection.length > 1 && <path className="projection" d={path(projection)} />}
            <path className="measured" d={path(history)} />
            {history.map((p, index) => (
              <circle
                key={p.time}
                className={clsx('point', trend.anomaly && index === history.length - 1 && 'anomaly')}
                cx={x(p.time)}
                cy={y(p.kg)}
                r={trend.anomaly && index === history.length - 1 ? 5 : 3}
              />
            ))}
            {trend.anomaly && trend.expectedKg !== null && (
              <circle className="expected" cx={x(last.time)} cy={y(trend.expectedKg)} r={4} />
            )}
            {shown && (
              <>
                <line
                  className="cursor"
                  x1={x(shown.time)}
                  x2={x(shown.time)}
                  y1={PAD.top}
                  y2={PAD.top + innerHeight}
                />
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
        {shown && (
          <Paper
            elevation={3}
            className={clsx('tip', x(shown.time) > width / 2 && 'left')}
            ref={cssVars({ '--tip-x': `${x(shown.time)}px`, '--tip-y': `${y(shown.kg)}px` })}
          >
            <Typography variant="body2" className="tip-value">
              {formatKg(shown.kg)}
            </Typography>
            <Typography variant="caption" className="muted">
              {shown.projected ? `Projected · ${formatDay(shown.time)}` : formatDay(shown.time)}
            </Typography>
          </Paper>
        )}
      </Box>
      <Stack direction="row" className="legend" component="ul" aria-label="Legend">
        <Box component="li" className="key measured-key">
          Measured
        </Box>
        {trendLine.length > 0 && (
          <Box component="li" className="key trend-key">
            Trend
          </Box>
        )}
        {projection.length > 1 && (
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
    </Stack>
  )
}

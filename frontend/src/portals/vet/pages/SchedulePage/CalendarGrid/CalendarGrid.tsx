import './CalendarGrid.css';
import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link } from 'react-router';
import type { AppointmentRisk } from '../../../../../api/generated/insights';
import type { Appointment, OpeningHours } from '../../../../../api/generated/portal';
import { toShortId } from '../../../../../lib/ids';
import { cssVars } from '../../../../../lib/cssVars';
import {
  formatClock,
  formatHour,
  minutesInZone,
  placeInLanes,
  visibleRange,
  weekdayOf,
  toMinutes,
} from '../calendar';

export type CalendarColumn = {
  key: string;
  title: string;
  subtitle?: string | undefined;
  date: string;
  isToday: boolean;
  appointments: Appointment[];
  dayTestId: boolean;
};

type Props = {
  columns: CalendarColumn[];
  hours: OpeningHours | undefined;
  timeZone: string | undefined;
  risks: Map<string, AppointmentRisk> | undefined;
  showVet: boolean;
  dayTestIdOnGrid?: string | undefined;
};

const PX_PER_MINUTE = 1.6;

function closedBands(hours: OpeningHours | undefined, date: string, start: number, end: number) {
  const span = hours?.[weekdayOf(date)];
  if (!span) return [{ from: start, to: end }];
  const bands = [];
  if (toMinutes(span.open) > start) bands.push({ from: start, to: toMinutes(span.open) });
  if (toMinutes(span.close) < end) bands.push({ from: toMinutes(span.close), to: end });
  return bands;
}

function useNowMinute(timeZone: string | undefined): number {
  const [now, setNow] = useState(() => minutesInZone(new Date().toISOString(), timeZone));
  useEffect(() => {
    const timer = setInterval(() => setNow(minutesInZone(new Date().toISOString(), timeZone)), 60_000);
    return () => clearInterval(timer);
  }, [timeZone]);
  return now;
}

export function CalendarGrid({ columns, hours, timeZone, risks, showVet, dayTestIdOnGrid }: Props) {
  const placedByColumn = columns.map((column) => placeInLanes(column.appointments, timeZone));
  const range = visibleRange(
    hours,
    columns.map((c) => c.date),
    placedByColumn.flat(),
  );
  const height = (range.end - range.start) * PX_PER_MINUTE;
  const hourMarks = Array.from(
    { length: (range.end - range.start) / 60 + 1 },
    (_, i) => range.start + i * 60,
  );
  const nowMinute = useNowMinute(timeZone);
  const y = (minute: number) => (minute - range.start) * PX_PER_MINUTE;

  return (
    <Stack
      className="calendar-grid"
      data-testid={dayTestIdOnGrid ? 'day-view' : undefined}
      data-date={dayTestIdOnGrid}
    >
      <Stack direction="row" className="heads">
        <Box className="gutter" />
        {columns.map((column) => (
          <Stack key={column.key} className={clsx('head', column.isToday && 'today')}>
            <Typography variant="body2" className="head-title">
              {column.title}
            </Typography>
            {column.subtitle && (
              <Typography variant="caption" className="head-subtitle">
                {column.subtitle}
              </Typography>
            )}
          </Stack>
        ))}
      </Stack>
      <Stack direction="row" className="body">
        <Box className="gutter hours" ref={cssVars({ '--height': `${height}px` })}>
          {hourMarks.slice(0, -1).map((minute) => (
            <Typography
              key={minute}
              variant="caption"
              className="hour-label"
              component="span"
              ref={cssVars({ '--top': `${y(minute)}px` })}
            >
              {formatHour(minute)}
            </Typography>
          ))}
        </Box>
        {columns.map((column, index) => (
          <Box
            key={column.key}
            className={clsx('column', column.isToday && 'today')}
            ref={cssVars({ '--height': `${height}px` })}
            data-testid={column.dayTestId ? 'day-view' : undefined}
            data-date={column.dayTestId ? column.date : undefined}
          >
            {hourMarks.map((minute) => (
              <Box key={minute} className="hour-line" ref={cssVars({ '--top': `${y(minute)}px` })} />
            ))}
            {closedBands(hours, column.date, range.start, range.end).map((band) => (
              <Box
                key={band.from}
                className="closed"
                ref={cssVars({ '--top': `${y(band.from)}px`, '--height': `${y(band.to) - y(band.from)}px` })}
              />
            ))}
            {column.isToday && nowMinute >= range.start && nowMinute <= range.end && (
              <Box className="now" ref={cssVars({ '--top': `${y(nowMinute)}px` })} />
            )}
            {(placedByColumn[index] ?? []).map((placed) => {
              const a = placed.appointment;
              const risk = risks?.get(a.id);
              const short = placed.endMinute - placed.startMinute < 30;
              return (
                <ButtonBase
                  key={a.id}
                  component={Link}
                  to={`/clinic/appointments/${toShortId(a.id)}`}
                  className={clsx('block', a.status.replace('_', '-'), short && 'short')}
                  ref={cssVars({
                    '--top': `${y(placed.startMinute) + 1}px`,
                    '--height': `${Math.max(y(placed.endMinute) - y(placed.startMinute) - 2, 18)}px`,
                    '--left': `${(placed.lane / placed.lanes) * 100}%`,
                    '--width': `${100 / placed.lanes}%`,
                  })}
                  data-testid="appointment-item"
                  data-appointment-id={a.id}
                  data-status={a.status}
                >
                  <Stack className="block-content" data-testid="appointment-link">
                    <Typography variant="caption" className="block-time">
                      {formatClock(placed.startMinute)}
                    </Typography>
                    <Typography variant="body2" className="block-title" noWrap>
                      {a.petName}
                      {a.urgency === 'urgent' && (
                        <Box component="span" className="urgent-mark" aria-label="Urgent" />
                      )}
                      {risk && risk.level !== 'low' && (
                        <Tooltip title={`${Math.round(risk.probability * 100)}% chance of a no-show`}>
                          <Box component="span" className="risk-mark" data-testid="risk-mark" />
                        </Tooltip>
                      )}
                    </Typography>
                    {!short && (
                      <Typography variant="caption" className="block-meta" noWrap>
                        {showVet ? a.vetDisplayName : a.reason}
                      </Typography>
                    )}
                    {a.urgency && (
                      <Typography component="span" className="sr-only" data-testid="appointment-urgency">
                        {a.urgency}
                      </Typography>
                    )}
                  </Stack>
                </ButtonBase>
              );
            })}
          </Box>
        ))}
      </Stack>
    </Stack>
  );
}

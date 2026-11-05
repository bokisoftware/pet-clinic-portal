import { dateTimeFormat, displayZone } from '../../../../../lib/regional';

export function formatDayAndTime(iso: string, timeZone: string | undefined): string {
  return dateTimeFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: displayZone(timeZone),
  }).format(new Date(iso));
}

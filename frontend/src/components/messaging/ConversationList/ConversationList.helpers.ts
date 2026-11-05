import { dateIsoIn, formatTime } from '../../../lib/format';
import { dateTimeFormat, displayZone } from '../../../lib/regional';

export function when(iso: string): string {
  const today = dateIsoIn(new Date().toISOString());
  return dateIsoIn(iso) === today
    ? formatTime(iso)
    : dateTimeFormat({ day: 'numeric', month: 'short', timeZone: displayZone(undefined) }).format(
        new Date(iso),
      );
}

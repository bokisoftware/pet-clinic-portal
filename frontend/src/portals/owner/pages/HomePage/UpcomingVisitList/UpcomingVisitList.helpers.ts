import { dateTimeFormat, displayZone } from '../../../../../lib/regional';

export function part(iso: string, options: Intl.DateTimeFormatOptions, timeZone: string | undefined): string {
  return dateTimeFormat({ ...options, timeZone: displayZone(timeZone) }).format(new Date(iso));
}

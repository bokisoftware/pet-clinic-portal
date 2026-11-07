import { formatCalendar } from '../../../../../lib/format';

export function monthLabel(month: string): string {
  return formatCalendar(`${month}-01`, 'month');
}

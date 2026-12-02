import { formatCalendarDate } from '../../../utils/format';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DATED_LABEL = /^(.+), (\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/;

export function regionalCitationLabel(label: string): string {
  const match = DATED_LABEL.exec(label);
  if (!match) return label;
  const [, kind, day, month, year] = match;
  const monthIndex = MONTHS.indexOf(month ?? '');
  if (!kind || !day || !year || monthIndex < 0) return label;
  const isoDay = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  return `${kind}, ${formatCalendarDate(isoDay)}`;
}

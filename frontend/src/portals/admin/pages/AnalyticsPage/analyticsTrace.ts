import { toShortId } from '../../../../lib/ids';
import { formatDate } from '../../../../lib/format';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toolLabel(name: string): string {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function describe(value: unknown, clinicName: (id: string) => string | undefined): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'row' : 'rows'}`;
  if (typeof value !== 'object') return String(value);
  const entries: [string, unknown][] = Object.entries(value);
  return entries
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => {
      const key = k.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
      if (typeof v === 'string' && UUID.test(v)) return `${key}: ${clinicName(v) ?? toShortId(v)}`;
      if (typeof v === 'string' && ISO_DATE.test(v)) return `${key}: ${formatDate(v)}`;
      if (typeof v === 'number' && k === 'rate') return `${key}: ${Math.round(v * 1000) / 10}%`;
      if (Array.isArray(v)) return `${key}: ${v.length}`;
      if (typeof v === 'object') return `${key}: ${describe(v, clinicName)}`;
      return `${key}: ${String(v)}`;
    })
    .join(', ');
}

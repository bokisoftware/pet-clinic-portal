import type { Clinic, OpeningHours, CreateClinicBody } from '../../api/generated';
import type { ClinicFormValues, Day, HoursValue } from './ClinicFormDialog.types';
import { DEFAULT_HOURS, DAYS } from './ClinicFormDialog.constants';

export function toValues(clinic: Clinic | undefined): ClinicFormValues {
  const hours = { ...DEFAULT_HOURS };
  if (clinic) {
    for (const d of DAYS) {
      const h = clinic.openingHours[d];
      hours[d] = h ? { open: true, from: h.open, to: h.close } : { open: false, from: '09:00', to: '17:00' };
    }
  }
  return {
    slug: clinic?.slug ?? '',
    name: clinic?.name ?? '',
    address: clinic?.address ?? '',
    timezone: clinic?.timezone ?? 'Europe/Berlin',
    hours,
  };
}

export function toOpeningHours(hours: Record<Day, HoursValue>): OpeningHours {
  const day = (d: Day) => (hours[d].open ? { open: hours[d].from, close: hours[d].to } : null);
  return {
    mon: day('mon'),
    tue: day('tue'),
    wed: day('wed'),
    thu: day('thu'),
    fri: day('fri'),
    sat: day('sat'),
    sun: day('sun'),
  };
}

export function toClinicInput(v: ClinicFormValues): CreateClinicBody {
  return {
    slug: v.slug.trim(),
    name: v.name.trim(),
    address: v.address.trim(),
    timezone: v.timezone.trim(),
    openingHours: toOpeningHours(v.hours),
  };
}

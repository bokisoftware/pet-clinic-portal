import type { OpeningHours } from '../../../../../api/generated';
import type { Values } from './HoursSection.types';
import { WEEK, DEFAULT_SPAN } from './HoursSection.constants';

export function toHoursValues(hours: OpeningHours): Values {
  const values = {} as Values;
  for (const [day] of WEEK) {
    const span = hours[day];
    values[day] = span ? { open: true, from: span.open, to: span.close } : { open: false, ...DEFAULT_SPAN };
  }
  return values;
}

export function toOpeningHours(values: Values): OpeningHours {
  const day = (key: keyof OpeningHours) =>
    values[key].open ? { open: values[key].from, close: values[key].to } : null;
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

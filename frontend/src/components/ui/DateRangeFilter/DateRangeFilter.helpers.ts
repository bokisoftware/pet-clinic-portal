import dayjs, { type Dayjs } from 'dayjs';

export function toIso(value: Dayjs | null): string | null {
  return value?.isValid() ? value.format('YYYY-MM-DD') : null;
}

export function toDay(iso: string | null | undefined): Dayjs | null {
  return iso ? dayjs(iso) : null;
}

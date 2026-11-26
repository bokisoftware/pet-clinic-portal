import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import type { PickerKind } from './PickerField.types';

dayjs.extend(customParseFormat);

const FORMAT: Record<PickerKind, string> = {
  date: 'YYYY-MM-DD',
  time: 'HH:mm',
  datetime: 'YYYY-MM-DDTHH:mm',
};

export function fromText(kind: PickerKind, text: string | undefined): Dayjs | null {
  if (!text) return null;
  const parsed = dayjs(text, FORMAT[kind], true);
  return parsed.isValid() ? parsed : null;
}

export function toText(kind: PickerKind, value: Dayjs | null): string | null {
  if (value === null) return '';
  return value.isValid() ? value.format(FORMAT[kind]) : null;
}

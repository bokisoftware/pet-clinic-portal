import type { LetterheadBody, LetterheadResponse } from '../../../../../api/generated';
import { zLetterheadBody } from '../../../../../api/generated/zod.gen';
import { firstField } from '../../../../../lib/bodyResolver';
import type { Values } from './LetterheadSection.types';

export function toValues(letterhead: LetterheadResponse): Values {
  return {
    clinicName: letterhead.clinicName,
    address: (letterhead.addressLines ?? []).join('\n'),
    phone: letterhead.phone,
    email: letterhead.email,
    website: letterhead.website,
    accentColor: letterhead.accentColor,
    footer: letterhead.footer,
  };
}

export function toLetterheadBody(values: Values): LetterheadBody {
  return {
    clinicName: values.clinicName.trim(),
    addressLines: values.address
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    phone: values.phone.trim(),
    email: values.email.trim(),
    website: values.website.trim(),
    accentColor: values.accentColor,
    footer: values.footer.trim(),
  };
}

export function letterheadField(path: readonly PropertyKey[], values: Values): string | undefined {
  return path[0] === 'addressLines' ? 'address' : firstField(path, values);
}

export function isAccent(value: string): boolean {
  return zLetterheadBody.shape.accentColor.safeParse(value).success;
}

import type { LetterheadResponse } from '../../../../../api/generated';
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

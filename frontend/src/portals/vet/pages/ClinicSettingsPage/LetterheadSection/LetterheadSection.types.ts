import type { LetterheadResponse } from '../../../../../api/generated/documents';

export type Values = {
  clinicName: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  accentColor: string;
  footer: string;
};

export type Props = { clinicId: string; letterhead: LetterheadResponse; canEdit: boolean };

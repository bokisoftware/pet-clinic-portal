import type { PriceListItemDto, UpdateClinicBody } from '../../../../api/generated';

export type Calls = {
  clinicPatches: UpdateClinicBody[];
  staffPatches: { userId: string; body: unknown }[];
  deactivated: string[];
  prices: PriceListItemDto[][];
  passwords: unknown[];
};

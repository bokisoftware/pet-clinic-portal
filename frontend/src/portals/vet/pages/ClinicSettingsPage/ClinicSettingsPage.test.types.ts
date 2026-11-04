import type { PriceListItemDto } from '../../../../api/generated/billing';
import type { UpdateClinicBody } from '../../../../api/generated/portal';

export type Calls = {
  clinicPatches: UpdateClinicBody[];
  staffPatches: { userId: string; body: unknown }[];
  deactivated: string[];
  prices: PriceListItemDto[][];
  passwords: unknown[];
};

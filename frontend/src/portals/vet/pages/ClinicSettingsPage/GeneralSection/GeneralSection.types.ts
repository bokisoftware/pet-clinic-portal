import type { Clinic, UpdateClinicBody } from '../../../../../api/generated/portal';

export type Values = { name: string; address: string; timezone: string; slug: string };

export type Props = {
  clinic: Clinic;
  canEdit: boolean;
  onSave: (patch: UpdateClinicBody) => Promise<void>;
};

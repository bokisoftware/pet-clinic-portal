import type { StaffDetail } from '../../../../../../api/generated';

export type Props = {
  open: boolean;
  clinicId: string;
  member: StaffDetail | null;
  onClose: () => void;
};

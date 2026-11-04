import type { StaffDetail } from '../../../../../../api/generated/portal';

export type Props = {
  member: StaffDetail | null;
  busy: boolean;
  onConfirm: (member: StaffDetail) => Promise<void>;
  onClose: () => void;
};

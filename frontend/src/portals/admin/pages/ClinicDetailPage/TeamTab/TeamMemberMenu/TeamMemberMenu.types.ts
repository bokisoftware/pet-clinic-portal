import type { StaffDetail } from '../../../../../../api/generated/portal';

export type Props = {
  member: StaffDetail;
  onEdit: () => void;
  onToggleManager: () => void;
  onDeactivate: () => void;
};

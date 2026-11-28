import type { StaffDetail } from '../../../../../../api/generated';

export type Props = {
  member: StaffDetail;
  onEdit: () => void;
  onToggleManager: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
};

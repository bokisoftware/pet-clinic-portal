import type { StaffRole } from '../../../../api/generated';

export type Props = {
  userName: string | undefined;
  otherRole: StaffRole | undefined;
  switching: boolean;
  onSwitch: (role: StaffRole) => void;
  onLogout: () => void;
};

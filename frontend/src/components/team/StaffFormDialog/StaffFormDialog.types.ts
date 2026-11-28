import type { StaffMember } from '../../../api/generated';

export type StaffFormValues = {
  email: string;
  displayName: string;
  specialties: string[];
  isManager: boolean;
};

export type Props = {
  open: boolean;
  clinicId: string;
  staff?: StaffMember | undefined;
  onClose: () => void;
};

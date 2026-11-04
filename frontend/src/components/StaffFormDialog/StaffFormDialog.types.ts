import type { CreateStaffMemberBody, StaffMember, UpdateStaffMemberBody } from '../../api/generated/portal';

export type StaffFormValues = {
  email: string;
  password: string;
  displayName: string;
  specialties: string;
  isManager: boolean;
};

export type Props = {
  open: boolean;
  staff?: StaffMember | undefined;
  onCreate: (body: CreateStaffMemberBody) => Promise<void>;
  onUpdate: (body: UpdateStaffMemberBody) => Promise<void>;
  onClose: () => void;
};

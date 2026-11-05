import type { StaffMember } from '../../../../../api/generated';

export type Props = {
  staff: StaffMember[];
  value: string | undefined;
  onChange: (vetUserId: string) => void;
};

import type { Pet, StaffMember } from '../../../../../api/generated';

export type Props = {
  clinicSlug: string;
  pets: Pet[];
  staff: StaffMember[];
  timeZone: string | undefined;
  today: string;
  duration: number;
};

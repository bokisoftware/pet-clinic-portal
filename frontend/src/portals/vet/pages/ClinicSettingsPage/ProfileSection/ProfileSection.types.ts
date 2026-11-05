import type { StaffDetail, UpdateStaffMemberBody } from '../../../../../api/generated';

export type Values = { displayName: string; specialties: string[] };

export type Props = { me: StaffDetail; onSave: (patch: UpdateStaffMemberBody) => Promise<void> };

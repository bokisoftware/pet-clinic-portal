import type { StaffDetail, UpdateStaffMemberBody } from '../../../../../api/generated/portal';

export type Values = { displayName: string; specialties: string[] };

export type Props = { me: StaffDetail; onSave: (patch: UpdateStaffMemberBody) => Promise<void> };

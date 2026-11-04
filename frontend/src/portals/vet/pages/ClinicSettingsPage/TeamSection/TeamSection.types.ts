import type { StaffDetail } from '../../../../../api/generated/portal';

export type Member = StaffDetail & { isManager: boolean };

export type Props = { clinicId: string; currentUserId: string; isManager: boolean };

export type MenuTarget = { anchor: HTMLElement; member: Member };

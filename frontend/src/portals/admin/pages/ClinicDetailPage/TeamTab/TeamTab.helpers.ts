import type { StaffDetail } from '../../../../../api/generated';

export function teamRows(team: StaffDetail[], status: string | null, role: string | null): StaffDetail[] {
  return team.filter(
    (member) =>
      (!status || (status === 'active') === member.isActive) &&
      (!role || (role === 'manager') === member.isManager),
  );
}

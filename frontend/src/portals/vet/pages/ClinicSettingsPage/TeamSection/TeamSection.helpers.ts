import type { StaffDetail } from '../../../../../api/generated';
import type { Tone } from '../../../../../lib/status.types';

export function memberLabel(member: StaffDetail): string {
  if (member.isManager) return 'manager';
  return member.isActive ? 'active' : 'inactive';
}

export function memberTone(member: StaffDetail): Tone {
  if (!member.isActive) return 'neutral';
  return member.isManager ? 'primary' : 'success';
}

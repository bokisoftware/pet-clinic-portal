import type { RegisterOwnerBody } from '../../api/generated';
import type { Values } from './RegisterPage.types';

export function registration(clinicSlug: string, values: Values, withPassword: boolean): RegisterOwnerBody {
  const { password, ...rest } = values;
  return { clinicSlug, ...rest, ...(withPassword ? { password } : {}) };
}

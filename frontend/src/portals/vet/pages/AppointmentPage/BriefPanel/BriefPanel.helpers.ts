import { formatKg, signOf } from '../../../../../lib/format';

export function signed(kg: number): string {
  return `${signOf(kg)}${formatKg(Math.abs(kg))}`;
}

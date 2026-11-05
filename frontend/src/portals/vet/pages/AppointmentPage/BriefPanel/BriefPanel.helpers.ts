import { formatKg } from '../../../../../lib/format';

export function signed(kg: number): string {
  return `${kg > 0 ? '+' : kg < 0 ? '−' : ''}${formatKg(Math.abs(kg))}`;
}

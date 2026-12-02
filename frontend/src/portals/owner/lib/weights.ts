import type { PetRecord } from '../../../api/generated';

export type WeightPoint = { at: string; kg: number };

export function weightSeries(records: PetRecord[]): WeightPoint[] {
  return records
    .flatMap((record) => (record.kind === 'weight' ? [{ at: record.occurredAt, kg: record.data.kg }] : []))
    .sort((first, second) => Date.parse(first.at) - Date.parse(second.at));
}

export function formatKg(kg: number): string {
  return `${Number(kg.toFixed(1))} kg`;
}

export function formatKgChange(kg: number): string {
  const rounded = Number(kg.toFixed(1));
  if (rounded === 0) return 'No change';
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)} kg`;
}

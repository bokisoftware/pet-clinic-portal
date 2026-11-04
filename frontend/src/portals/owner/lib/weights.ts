import type { PetRecord } from '../../../api/generated/portal';

export type WeightPoint = { at: string; kg: number };

export function weightSeries(records: PetRecord[]): WeightPoint[] {
  return records
    .flatMap((record) =>
      record.kind === 'weight' && 'kg' in record.data ? [{ at: record.occurredAt, kg: record.data.kg }] : [],
    )
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export function formatKg(kg: number): string {
  return `${Number(kg.toFixed(1))} kg`;
}

export function formatKgChange(kg: number): string {
  const rounded = Number(kg.toFixed(1));
  if (rounded === 0) return 'No change';
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)} kg`;
}

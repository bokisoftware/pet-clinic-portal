export type WeightRange = '6m' | '1y' | 'all';

export type RangeOption = { value: WeightRange; label: string; days: number | null };

export type Props = { value: WeightRange; onChange: (value: WeightRange) => void };

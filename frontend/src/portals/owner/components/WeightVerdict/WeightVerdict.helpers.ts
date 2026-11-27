import type { WeightTrendResponse, WeightVerdict } from '../../../../api/generated';
import type { Tone } from '../../../../lib/status.types';

export function verdictTone(anomaly: boolean, verdict: WeightVerdict): Tone {
  if (anomaly) return 'warning';
  return verdict === 'stable' ? 'success' : 'neutral';
}

export function unusualLabel({
  lastKg,
  expectedKg,
}: Pick<WeightTrendResponse, 'lastKg' | 'expectedKg'>): string {
  if (lastKg === null || expectedKg === null) return 'Unusual change';
  return lastKg > expectedKg ? 'Heavier than usual' : 'Lighter than usual';
}

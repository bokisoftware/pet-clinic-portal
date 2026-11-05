import type { WeightVerdict } from '../../../../api/generated';
import type { Tone } from '../../../../lib/status.types';

export function verdictTone(anomaly: boolean, verdict: WeightVerdict): Tone {
  if (anomaly) return 'warning';
  return verdict === 'stable' ? 'success' : 'neutral';
}

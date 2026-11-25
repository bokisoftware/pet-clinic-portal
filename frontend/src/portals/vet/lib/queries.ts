import type { AppointmentRisk } from '../../../api/generated';
import { queryOptions } from '@tanstack/react-query';
import { listAppointmentRisksOptions } from '../../../api/generated/@tanstack/react-query.gen';

function toRiskMap(risks: AppointmentRisk[]): Map<string, AppointmentRisk> {
  return new Map(risks.map((risk) => [risk.appointmentId, risk]));
}

export function appointmentRisksQuery(appointmentIds: string[], on = true) {
  const ids = [...new Set(appointmentIds)].sort();
  return queryOptions({
    ...listAppointmentRisksOptions({ query: { ids: ids.join(',') } }),
    enabled: on && ids.length > 0,
    staleTime: 5 * 60_000,
    select: toRiskMap,
  });
}

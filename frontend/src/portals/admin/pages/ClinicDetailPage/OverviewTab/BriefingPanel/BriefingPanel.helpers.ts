import type { Briefing } from '../../../../../../api/generated';

export function factLine(briefing: Briefing, ids: string[]): string {
  return ids
    .map((id) => briefing.facts.find((fact) => fact.id === id))
    .filter((fact) => fact !== undefined)
    .map((fact) => `${fact.label}: ${fact.value}`)
    .join(' · ');
}

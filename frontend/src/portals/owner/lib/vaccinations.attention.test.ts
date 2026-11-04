import { describe, expect, it } from 'vitest';
import { needsAttention } from './vaccinations';
import type { VaccinationDue } from './vaccinations.types';

function due(state: VaccinationDue['state']): VaccinationDue {
  return { state } as VaccinationDue;
}

describe('needsAttention', () => {
  it('flags overdue and due vaccinations but not current ones', () => {
    expect(needsAttention(due('overdue'))).toBe(true);
    expect(needsAttention(due('due'))).toBe(true);
    expect(needsAttention(due('current'))).toBe(false);
  });
});

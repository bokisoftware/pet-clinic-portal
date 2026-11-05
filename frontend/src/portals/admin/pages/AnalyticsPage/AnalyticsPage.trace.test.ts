import { describe as suite, expect, it } from 'vitest';
import { describe, toolLabel } from './AnalyticsPage.helpers';

suite('analytics trace formatting', () => {
  it('names tools in plain words', () => {
    expect(toolLabel('noShowRate')).toBe('No show rate');
    expect(toolLabel('appointmentsByVet')).toBe('Appointments by vet');
  });

  it('shows dates as dates, rates as percentages and clinic ids as names', () => {
    const clinicId = '00000000-0000-4000-8000-000100000001';
    const text = describe({ clinicId, from: '2026-01-01T00:00:00Z', rate: 0.333 }, (id) =>
      id === clinicId ? 'North Paws' : undefined,
    );
    expect(text).toContain('clinic id: North Paws');
    expect(text).toContain('rate: 33.3%');
    expect(text).not.toContain('T00:00:00Z');
  });
});

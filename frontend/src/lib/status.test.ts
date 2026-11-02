import { describe, expect, it } from 'vitest';
import { appointmentStatusLabel, appointmentStatusTone, urgencyTone } from './status';

describe('status tones', () => {
  it('maps every appointment status to a tone', () => {
    expect(appointmentStatusTone('requested')).toBe('warning');
    expect(appointmentStatusTone('confirmed')).toBe('primary');
    expect(appointmentStatusTone('completed')).toBe('success');
    expect(appointmentStatusTone('cancelled')).toBe('neutral');
    expect(appointmentStatusTone('no_show')).toBe('error');
  });

  it('labels statuses in plain words', () => {
    expect(appointmentStatusLabel('no_show')).toBe('no show');
    expect(appointmentStatusLabel('confirmed')).toBe('confirmed');
  });

  it('colours urgent triage red, soon amber and everything else neutral', () => {
    expect(urgencyTone('urgent')).toBe('error');
    expect(urgencyTone('soon')).toBe('warning');
    expect(urgencyTone('routine')).toBe('neutral');
  });
});

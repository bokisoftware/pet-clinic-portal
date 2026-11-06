import { describe, expect, it } from 'vitest';
import { ANALYTICS_TOOL_SPECS, runAnalyticsTool, type AnalyticsSource } from './analytics.tools.js';

function source(calls: unknown[][]): AnalyticsSource {
  return {
    countAppointments: async (f) => {
      calls.push(['countAppointments', f]);
      return 8;
    },
    noShowRate: async (f) => {
      calls.push(['noShowRate', f]);
      return { completed: 3, noShow: 1, rate: 0.25 };
    },
    appointmentsByVet: async (clinicId, r) => {
      calls.push(['appointmentsByVet', clinicId, r]);
      return [];
    },
    patientsByClinic: async (r) => {
      calls.push(['patientsByClinic', r]);
      return [];
    },
    revenueProxy: async (f) => {
      calls.push(['revenueProxy', f]);
      return { completedAppointments: 3, totalMinutes: 90 };
    },
  };
}

describe('analytics tools', () => {
  it('exposes the five tools with an optional clinicId each', () => {
    expect(ANALYTICS_TOOL_SPECS.map((t) => t.name)).toEqual([
      'countAppointments',
      'noShowRate',
      'appointmentsByVet',
      'patientsByClinic',
      'revenueProxy',
    ]);
  });

  it('parses dates and forwards filters to the source', async () => {
    const calls: unknown[][] = [];
    const s = source(calls);
    expect(
      await runAnalyticsTool(s, 'countAppointments', {
        clinicId: 'c1',
        status: 'completed',
        from: '2026-01-01T00:00:00.000Z',
      }),
    ).toEqual({ count: 8 });
    expect(calls[0]).toEqual([
      'countAppointments',
      { clinicId: 'c1', from: new Date('2026-01-01T00:00:00.000Z'), status: 'completed' },
    ]);
    expect(await runAnalyticsTool(s, 'revenueProxy', {})).toEqual({
      completedAppointments: 3,
      totalMinutes: 90,
    });
    await runAnalyticsTool(s, 'appointmentsByVet', { clinicId: 'c1' });
    expect(calls.at(-1)).toEqual(['appointmentsByVet', 'c1', {}]);
  });

  it('returns an error object (never throws) for bad arguments or an unknown tool', async () => {
    const s = source([]);
    expect(await runAnalyticsTool(s, 'countAppointments', { status: 'maybe' })).toMatchObject({
      error: 'invalid arguments',
    });
    expect(await runAnalyticsTool(s, 'appointmentsByVet', {})).toMatchObject({ error: 'invalid arguments' });
    expect(await runAnalyticsTool(s, 'dropTables', {})).toMatchObject({ error: 'unknown tool dropTables' });
  });
});

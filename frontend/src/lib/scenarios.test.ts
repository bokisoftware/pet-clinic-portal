import { describe, expect, it } from 'vitest';
import { toShortId } from './ids';
import { clientTicks, markRoute, markScenarioStep, scenarioHref, SCENARIOS } from './scenarios';

const step = (key: string) => {
  const found = SCENARIOS.flatMap((scenario) => scenario.steps).find((s) => s.key === key);
  if (!found) throw new Error(key);
  return found;
};

describe('scenarios', () => {
  it('has things to try for every role with unique keys', () => {
    const steps = SCENARIOS.flatMap((scenario) => scenario.steps);
    expect(new Set(steps.map((s) => s.key)).size).toBe(steps.length);
    expect(new Set(steps.map((s) => s.role))).toEqual(new Set(['vet', 'owner', 'admin']));
  });

  it('links each step to its portal', () => {
    const clinicId = 'dddddddd-dddd-4ddd-8ddd-dddddddd0001';
    const place = { clinicSlug: 'demo-01', clinicId };
    expect(scenarioHref(step('visit.confirmed'), place)).toBe('/clinic/today');
    expect(scenarioHref(step('visit.paid'), place)).toBe('/portal/demo-01/invoices');
    expect(scenarioHref(step('admin.briefing'), place)).toBe('/admin/overview');
    expect(scenarioHref(step('admin.campaign.read'), place)).toBe('/mail');
    expect(scenarioHref(step('admin.team'), place)).toBe(`/admin/clinics/${toShortId(clinicId)}?tab=team`);
    expect(scenarioHref(step('admin.team'), { clinicSlug: 'demo-01' })).toBe('/admin/clinics');
  });

  it('ticks admin pages as they are opened and the campaign once the owner reads mail after sending', () => {
    markRoute('/admin/overview', 'admin');
    markRoute('/admin/analytics', 'admin');
    expect(clientTicks()['admin.briefing']).toBe(true);
    expect(clientTicks()['admin.analytics.opened']).toBe(true);
    markRoute('/mail/m1', 'owner');
    expect(clientTicks()['admin.campaign.read']).toBeUndefined();
    markScenarioStep('admin.campaign.sent');
    markRoute('/mail/m1', 'vet');
    expect(clientTicks()['admin.campaign.read']).toBeUndefined();
    markRoute('/mail/m1', 'owner');
    expect(clientTicks()['admin.campaign.read']).toBe(true);
  });
});

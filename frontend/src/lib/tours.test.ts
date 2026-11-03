import { describe, expect, it } from 'vitest';
import { stepsFor } from './tours';

describe('tours', () => {
  it('shows the campaigns step to clinic managers only', () => {
    const titles = (manager: boolean) => stepsFor('vet', true, manager).map((step) => step.title);
    expect(titles(true)).toContain('Campaigns');
    expect(titles(false)).not.toContain('Campaigns');
    const campaigns = stepsFor('vet', false, true).find((step) => step.title === 'Campaigns');
    expect(campaigns).toMatchObject({ target: '[data-testid="nav-campaigns"]', inMenu: true });
  });

  it('shows the owner the demo steps only in the demo', () => {
    expect(stepsFor('owner', false).some((step) => step.demoOnly)).toBe(false);
    expect(stepsFor('owner', true).some((step) => step.demoOnly)).toBe(true);
  });
});

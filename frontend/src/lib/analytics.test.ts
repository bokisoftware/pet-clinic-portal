import { afterEach, describe, expect, it, vi } from 'vitest';
import { initAnalytics, resetAnalytics, routePattern, trackPage } from './analytics';

describe('analytics', () => {
  afterEach(() => {
    resetAnalytics();
    Reflect.deleteProperty(window, 'umami');
    document.head.querySelectorAll('script[data-website-id]').forEach((node) => node.remove());
  });

  it('stays off without a website id and sends nothing', () => {
    const track = vi.fn();
    Reflect.set(window, 'umami', { track });
    expect(initAnalytics('')).toBe(false);
    trackPage('/clinic/today', false);
    expect(track).not.toHaveBeenCalled();
    expect(document.head.querySelector('script[data-website-id]')).toBeNull();
  });

  it('reports the route pattern, never the address, and tags demo traffic', () => {
    const sent: Record<string, unknown>[] = [];
    Reflect.set(window, 'umami', {
      track: (fill: (page: Record<string, unknown>) => Record<string, unknown>) =>
        sent.push(fill({ url: '/clinic/patients/4Ay6byq', title: 'Biscuit' })),
    });
    expect(initAnalytics('site-1')).toBe(true);
    expect(document.head.querySelector('script[data-website-id="site-1"]')).not.toBeNull();
    trackPage(
      routePattern([{ route: { path: '/clinic' } }, { route: {} }, { route: { path: 'patients/:petId' } }]),
      true,
    );
    expect(sent).toEqual([{ url: '/clinic/patients/:petId', title: 'Pet Portal', tag: 'demo' }]);
  });
});

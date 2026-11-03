import { describe, expect, it } from 'vitest';
import { stats } from '../../../../test-utils/campaign-fixtures';
import { funnelItems, funnelOf, hasActivity, linkItems, rateItems, timelineOf } from './campaignStats';

describe('campaign stats', () => {
  it('builds the funnel from both channels', () => {
    const funnel = funnelOf(stats);
    expect(funnel).toEqual({ recipients: 4, delivered: 8, opened: 3, clicked: 2 });
    expect(funnelItems(funnel).map((item) => [item.label, item.count, item.share])).toEqual([
      ['Recipients', 4, 1],
      ['Delivered', 8, 1],
      ['Opened or read', 3, 0.375],
      ['Clicked', 2, 0.25],
    ]);
    expect(funnelItems({ recipients: 0, delivered: 0, opened: 0, clicked: 0 }).map((i) => i.share)).toEqual([
      0, 0, 0, 0,
    ]);
  });

  it('lists the rates of the channels the campaign used', () => {
    expect(rateItems(stats, { channels: { inApp: true, email: true } }).map((i) => i.key)).toEqual([
      'email-open',
      'email-click',
      'in-app-read',
      'in-app-click',
    ]);
    expect(rateItems(stats, { channels: { inApp: false, email: true } })).toHaveLength(2);
    expect(rateItems(stats, { channels: { inApp: true, email: false } })[0]).toMatchObject({
      label: 'Notification read',
      count: 1,
      share: 0.25,
    });
  });

  it('shares the clicks between the links', () => {
    expect(linkItems(stats).map((item) => [item.count, item.share])).toEqual([
      [3, 0.75],
      [1, 0.25],
    ]);
  });

  it('labels hourly points uniquely and keeps a series per channel', () => {
    const timeline = timelineOf(stats, { inApp: true, email: true });
    expect(timeline.categories).toHaveLength(3);
    expect(new Set(timeline.categories).size).toBe(3);
    expect(timeline.series.map((s) => s.key)).toEqual(['opened', 'read', 'clicked']);
    expect(timeline.series[2]?.values).toEqual([0, 2, 0]);
    expect(timelineOf(stats, { inApp: false, email: true }).series.map((s) => s.key)).toEqual([
      'opened',
      'clicked',
    ]);
    const daily = timelineOf(
      {
        ...stats,
        timeline: [
          { at: '2026-06-12T00:00:00Z', opened: 1, clicked: 0, read: 0 },
          { at: '2026-06-13T00:00:00Z', opened: 0, clicked: 0, read: 0 },
        ],
      },
      { inApp: true, email: true },
    );
    expect(daily.categories).toHaveLength(2);
    expect(
      timelineOf({ ...stats, timeline: [stats.timeline[0]!] }, { inApp: true, email: true }).categories,
    ).toHaveLength(1);
  });

  it('knows whether anything happened yet', () => {
    expect(hasActivity(stats)).toBe(true);
    expect(
      hasActivity({ ...stats, timeline: [{ at: '2026-06-10T09:00:00Z', opened: 0, clicked: 0, read: 0 }] }),
    ).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { stats } from '../../../../test-utils/campaign-fixtures';
import {
  funnelItems,
  funnelOf,
  hasActivity,
  linkItems,
  linkLabel,
  rateItems,
  timelineOf,
} from './CampaignDetailPage.helpers';

describe('campaign stats', () => {
  it('builds the funnel from people, as shares of the recipients', () => {
    const funnel = funnelOf(stats);
    expect(funnel).toEqual({ recipients: 4, delivered: 4, opened: 2, clicked: 1 });
    expect(funnelItems(funnel).map((item) => [item.label, item.count, item.share])).toEqual([
      ['Recipients', 4, 1],
      ['Delivered', 4, 1],
      ['Opened or read', 2, 0.5],
      ['Clicked', 1, 0.25],
    ]);
    const one = funnelOf({
      ...stats,
      email: { sent: 1, failed: 0, opened: 1, clicked: 1, unsubscribed: 0 },
      inApp: { sent: 1, read: 0, clicked: 0 },
      people: { recipients: 1, delivered: 1, opened: 1, clicked: 1 },
    });
    expect(funnelItems(one).map((item) => [item.count, item.share])).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
      [1, 1],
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

  it('shares the clicks between the links and shows app links as paths', () => {
    expect(linkItems(stats).map((item) => [item.label, item.count, item.share])).toEqual([
      ['/portal/north-paws/appointments/new', 3, 0.75],
      ['https://example.com/news', 1, 0.25],
    ]);
    const origin = 'http://localhost:5175';
    expect(linkLabel('http://localhost:5175/portal/demo-12/appointments/new?x=1#top', origin)).toBe(
      '/portal/demo-12/appointments/new?x=1#top',
    );
    expect(linkLabel('/portal/demo-12/pets', origin)).toBe('/portal/demo-12/pets');
    expect(linkLabel('http://localhost:8080/portal/demo-12/pets', origin)).toBe(
      'http://localhost:8080/portal/demo-12/pets',
    );
    expect(linkLabel('https://example.com/news', origin)).toBe('https://example.com/news');
    expect(linkLabel('not a link', origin)).toBe('not a link');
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

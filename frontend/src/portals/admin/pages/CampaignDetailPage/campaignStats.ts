import type { CampaignResponse, CampaignStats } from '../../../../api/generated/campaigns';
import type { BarSeries } from '../../components/BarChart/BarChart';
import type { RankedItem } from '../../components/RankedBars/RankedBars';
import { dateTimeFormat } from '../../../../lib/regional';
import { linkTarget, ratio } from '../../../../lib/campaigns';

const HOUR_MS = 60 * 60 * 1000;

export type Funnel = { recipients: number; delivered: number; opened: number; clicked: number };

export function funnelOf(stats: CampaignStats): Funnel {
  return {
    recipients: Number(stats.people.recipients),
    delivered: Number(stats.people.delivered),
    opened: Number(stats.people.opened),
    clicked: Number(stats.people.clicked),
  };
}

export function funnelItems(funnel: Funnel): RankedItem[] {
  const share = (count: number) => ratio(count, funnel.recipients);
  return [
    { key: 'recipients', label: 'Recipients', count: funnel.recipients, share: share(funnel.recipients) },
    { key: 'delivered', label: 'Delivered', count: funnel.delivered, share: share(funnel.delivered) },
    { key: 'opened', label: 'Opened or read', count: funnel.opened, share: share(funnel.opened) },
    { key: 'clicked', label: 'Clicked', count: funnel.clicked, share: share(funnel.clicked) },
  ];
}

export function linkLabel(url: string, origin: string = window.location.origin): string {
  const target = linkTarget(url, origin);
  return target?.kind === 'app' ? target.path : url;
}

export function rateItems(stats: CampaignStats, campaign: Pick<CampaignResponse, 'channels'>): RankedItem[] {
  const items: RankedItem[] = [];
  if (campaign.channels.email) {
    items.push(
      {
        key: 'email-open',
        label: 'Email opened',
        count: Number(stats.email.opened),
        share: Number(stats.rates.emailOpen),
      },
      {
        key: 'email-click',
        label: 'Email clicked',
        count: Number(stats.email.clicked),
        share: Number(stats.rates.emailClick),
      },
    );
  }
  if (campaign.channels.inApp) {
    items.push(
      {
        key: 'in-app-read',
        label: 'Notification read',
        count: Number(stats.inApp.read),
        share: Number(stats.rates.inAppRead),
      },
      {
        key: 'in-app-click',
        label: 'Notification clicked',
        count: Number(stats.inApp.clicked),
        share: Number(stats.rates.inAppClick),
      },
    );
  }
  return items;
}

export function linkItems(stats: CampaignStats): RankedItem[] {
  const total = stats.links.reduce((sum, link) => sum + Number(link.clicks), 0);
  return stats.links.map((link) => ({
    key: link.url,
    label: linkLabel(link.url),
    count: Number(link.clicks),
    share: ratio(Number(link.clicks), total),
  }));
}

export type Timeline = { categories: string[]; titles: string[]; series: BarSeries[] };

export function timelineOf(stats: CampaignStats, channels: CampaignResponse['channels']): Timeline {
  const points = stats.timeline;
  const hourly = dateTimeFormat({ day: 'numeric', month: 'short', hour: 'numeric' });
  const daily = dateTimeFormat({ day: 'numeric', month: 'short' });
  const full = dateTimeFormat({ dateStyle: 'medium', timeStyle: 'short' });
  const seen = new Set<string>();
  const categories = points.map((point, index) => {
    const at = new Date(point.at);
    const next = points[index + 1];
    const previous = points[index - 1];
    const gap = next
      ? new Date(next.at).getTime() - at.getTime()
      : previous
        ? at.getTime() - new Date(previous.at).getTime()
        : HOUR_MS;
    let label = (gap <= HOUR_MS ? hourly : daily).format(at);
    while (seen.has(label)) label = `${label} `;
    seen.add(label);
    return label;
  });
  const series: BarSeries[] = [];
  if (channels.email) {
    series.push({
      key: 'opened',
      label: 'Email opened',
      tone: 'primary',
      values: points.map((p) => Number(p.opened)),
    });
  }
  if (channels.inApp) {
    series.push({
      key: 'read',
      label: 'Notification read',
      tone: 'muted',
      values: points.map((p) => Number(p.read)),
    });
  }
  series.push({
    key: 'clicked',
    label: 'Clicked',
    tone: 'accent',
    values: points.map((p) => Number(p.clicked)),
  });
  return { categories, titles: points.map((p) => full.format(new Date(p.at))), series };
}

export function hasActivity(stats: CampaignStats): boolean {
  return stats.timeline.some((p) => Number(p.opened) + Number(p.clicked) + Number(p.read) > 0);
}

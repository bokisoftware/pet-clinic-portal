import type { CampaignResponse, CampaignStats, TimelinePoint } from '../../../../api/generated';
import { formatDateTime } from '../../../../lib/format';
import { appOrigin } from '../../../../app/paths';
import type { BarSeries } from '../../components/BarChart/BarChart.types';
import type { RankedItem } from '../../components/RankedBars/RankedBars.types';
import { dateTimeFormat } from '../../../../lib/regional';
import { linkTarget, ratio } from '../../../../lib/campaigns';
import { NOT_SENT } from './CampaignDetailPage.constants';
import type { Funnel, Timeline } from './CampaignDetailPage.types';

export function count(value: number): string {
  return value.toLocaleString();
}

export function whenLabel(campaign: CampaignResponse): string {
  if (campaign.sentAt) return `Sent ${formatDateTime(campaign.sentAt)}`;
  if (campaign.scheduledAt) return `Scheduled for ${formatDateTime(campaign.scheduledAt)}`;
  return `Last changed ${formatDateTime(campaign.updatedAt)}`;
}

export function notYet(sent: boolean, message: string): string {
  return sent ? message : NOT_SENT;
}

const HOUR_MS = 60 * 60 * 1000;

export function funnelOf(stats: CampaignStats): Funnel {
  return {
    recipients: stats.people.recipients,
    delivered: stats.people.delivered,
    opened: stats.people.opened,
    clicked: stats.people.clicked,
  };
}

export function funnelItems(funnel: Funnel): RankedItem[] {
  const share = (reached: number) => ratio(reached, funnel.recipients);
  return [
    { key: 'recipients', label: 'Recipients', count: funnel.recipients, share: share(funnel.recipients) },
    { key: 'delivered', label: 'Delivered', count: funnel.delivered, share: share(funnel.delivered) },
    { key: 'opened', label: 'Opened or read', count: funnel.opened, share: share(funnel.opened) },
    { key: 'clicked', label: 'Clicked', count: funnel.clicked, share: share(funnel.clicked) },
  ];
}

export function linkLabel(url: string, origin: string = appOrigin()): string {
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
        count: stats.email.opened,
        share: stats.rates.emailOpen,
      },
      {
        key: 'email-click',
        label: 'Email clicked',
        count: stats.email.clicked,
        share: stats.rates.emailClick,
      },
    );
  }
  if (campaign.channels.inApp) {
    items.push(
      {
        key: 'in-app-read',
        label: 'Notification read',
        count: stats.inApp.read,
        share: stats.rates.inAppRead,
      },
      {
        key: 'in-app-click',
        label: 'Notification clicked',
        count: stats.inApp.clicked,
        share: stats.rates.inAppClick,
      },
    );
  }
  return items;
}

export function linkItems(stats: CampaignStats): RankedItem[] {
  const total = stats.links.reduce((sum, link) => sum + link.clicks, 0);
  return stats.links.map((link) => ({
    key: link.url,
    label: linkLabel(link.url),
    count: link.clicks,
    share: ratio(link.clicks, total),
  }));
}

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
    const gap = gapAround(at, next, previous);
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
      values: points.map((point) => point.opened),
    });
  }
  if (channels.inApp) {
    series.push({
      key: 'read',
      label: 'Notification read',
      tone: 'muted',
      values: points.map((point) => point.read),
    });
  }
  series.push({
    key: 'clicked',
    label: 'Clicked',
    tone: 'accent',
    values: points.map((point) => point.clicked),
  });
  return { categories, titles: points.map((point) => full.format(new Date(point.at))), series };
}

export function hasActivity(stats: CampaignStats): boolean {
  return stats.timeline.some((point) => point.opened + point.clicked + point.read > 0);
}

function gapAround(at: Date, next: TimelinePoint | undefined, previous: TimelinePoint | undefined): number {
  if (next) return new Date(next.at).getTime() - at.getTime();
  if (previous) return at.getTime() - new Date(previous.at).getTime();
  return HOUR_MS;
}

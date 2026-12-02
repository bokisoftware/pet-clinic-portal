import { formatNumber } from '../../../../../utils/format';
import './CampaignCharts.css';
import Stack from '@mui/material/Stack';
import { formatRate } from '../../../../../utils/campaigns';
import { BarChart } from '../../../components/BarChart';
import { ChartCard } from '../../../components/ChartCard';
import { RankedBars } from '../../../components/RankedBars';
import { NOT_SENT } from '../CampaignDetailPage';
import {
  funnelItems,
  funnelOf,
  hasActivity,
  linkItems,
  linkLabel,
  notYet,
  rateItems,
  timelineOf,
} from '../CampaignDetailPage.helpers';
import type { CampaignResponse, CampaignStats } from '../../../../../api/generated';

export type Props = { campaign: CampaignResponse; stats: CampaignStats };

export function CampaignCharts({ campaign, stats }: Props) {
  const sent = campaign.status === 'sending' || campaign.status === 'sent';
  const funnel = funnelOf(stats);
  const rates = rateItems(stats, campaign);
  const links = linkItems(stats);
  const timeline = timelineOf(stats, campaign.channels);
  const funnelAside = [
    stats.email.failed > 0 ? `${formatNumber(stats.email.failed)} email failed` : null,
    stats.email.unsubscribed > 0 ? `${formatNumber(stats.email.unsubscribed)} unsubscribed` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Stack className="campaign-charts" data-testid="campaign-stats">
      <ChartCard
        figure="campaign-funnel"
        title="Funnel"
        aside={funnelAside || undefined}
        highlighted={false}
        empty={sent ? null : NOT_SENT}
        table={{
          columns: ['Step', 'Count', 'Share'],
          rows: funnelItems(funnel).map((item) => ({
            key: item.key,
            cells: [item.label, formatNumber(item.count), formatRate(item.share)],
          })),
        }}
      >
        <RankedBars
          items={funnelItems(funnel)}
          label="Recipients, delivered, opened and clicked"
          testId="campaign-funnel"
          formatShare={formatRate}
        />
      </ChartCard>
      <ChartCard
        figure="campaign-rates"
        title="Rates"
        aside="Share of the messages delivered on each channel"
        highlighted={false}
        empty={sent ? null : NOT_SENT}
        table={{
          columns: ['Rate', 'Count', 'Share'],
          rows: rates.map((item) => ({
            key: item.key,
            cells: [item.label, formatNumber(item.count), formatRate(item.share)],
          })),
        }}
      >
        <RankedBars
          items={rates}
          label="Open and click rates"
          testId="campaign-rates"
          formatShare={formatRate}
        />
      </ChartCard>
      <ChartCard
        figure="campaign-links"
        title="Clicks per link"
        highlighted={false}
        empty={links.length > 0 ? null : notYet(sent, 'No clicks yet.')}
        table={{
          columns: ['Link', 'Clicks', 'People'],
          rows: stats.links.map((link) => ({
            key: link.url,
            cells: [linkLabel(link.url), formatNumber(link.clicks), formatNumber(link.uniqueClickers)],
          })),
        }}
      >
        <RankedBars items={links} label="Clicks per link" testId="campaign-links" formatShare={formatRate} />
      </ChartCard>
      <ChartCard
        figure="campaign-timeline"
        title="Over time"
        aside="Hourly for the first two days, then daily"
        highlighted={false}
        wide
        empty={hasActivity(stats) ? null : notYet(sent, 'No opens or clicks yet.')}
        table={{
          columns: ['Time', ...timeline.series.map((series) => series.label)],
          rows: timeline.categories.map((category, index) => ({
            key: category,
            cells: [
              timeline.titles[index] ?? category,
              ...timeline.series.map((series) => formatNumber(series.values[index] ?? 0)),
            ],
          })),
        }}
      >
        <BarChart
          categories={timeline.categories}
          tooltipTitles={timeline.titles}
          series={timeline.series}
          formatValue={(value) => formatNumber(value)}
          label="Opens, reads and clicks over time"
          testId="campaign-timeline"
        />
      </ChartCard>
    </Stack>
  );
}

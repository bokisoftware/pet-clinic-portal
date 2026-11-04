import './CampaignDetailPage.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router';
import { formatDateTime } from '../../../../lib/format';
import { useAuth } from '../../../../auth/useAuth';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { StatusDot } from '../../../../components/StatusDot';
import {
  campaignErrorMessage,
  campaignsBase,
  campaignStatusLabel,
  campaignStatusTone,
  formatRate,
  isEditable,
} from '../../../../lib/campaigns';
import { toShortId, toUuid } from '../../../../lib/ids';
import { BarChart } from '../../components/BarChart';
import { ChartCard } from '../../components/ChartCard';
import { RankedBars } from '../../components/RankedBars';
import {
  funnelItems,
  funnelOf,
  hasActivity,
  linkItems,
  linkLabel,
  rateItems,
  timelineOf,
} from './campaignStats';
import { useQuery } from '@tanstack/react-query';
import {
  getCampaignOptions,
  getCampaignStatsOptions,
} from '../../../../api/generated/campaigns/@tanstack/react-query.gen';

const NOT_SENT = 'Numbers appear once the campaign is sent.';

function count(value: number): string {
  return value.toLocaleString();
}

const LIVE_STATS_MS = 15_000;

export function CampaignDetailPage() {
  const { campaignId = '' } = useParams();
  const id = toUuid(campaignId);
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const campaign = useQuery({ ...getCampaignOptions({ path: { id: id ?? '' } }), enabled: id !== undefined });
  const live = campaign.data?.status === 'sending' || campaign.data?.status === 'sent';
  const stats = useQuery({
    ...getCampaignStatsOptions({ path: { id: id ?? '' } }),
    enabled: id !== undefined,
    refetchInterval: live ? LIVE_STATS_MS : false,
  });
  const data = campaign.data;

  if (campaign.isPending) {
    return (
      <Stack className="campaign-detail-page" data-testid="campaign-detail-page">
        <LoadingState label="Loading campaign" />
      </Stack>
    );
  }
  if (campaign.isError || !data) {
    return (
      <Stack className="campaign-detail-page" data-testid="campaign-detail-page">
        <PageHeader back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }} title="Campaign" />
        <ErrorState
          message={campaignErrorMessage(campaign.error, 'The campaign could not be loaded.')}
          onRetry={() => void campaign.refetch()}
        />
      </Stack>
    );
  }

  const sent = data.status === 'sending' || data.status === 'sent';
  const when = data.sentAt
    ? `Sent ${formatDateTime(data.sentAt)}`
    : data.scheduledAt
      ? `Scheduled for ${formatDateTime(data.scheduledAt)}`
      : `Last changed ${formatDateTime(data.updatedAt)}`;
  const s = stats.data;
  const funnel = s ? funnelOf(s) : null;
  const rates = s ? rateItems(s, data) : [];
  const links = s ? linkItems(s) : [];
  const timeline = s ? timelineOf(s, data.channels) : null;
  const failed = s ? Number(s.email.failed) : 0;
  const unsubscribed = s ? Number(s.email.unsubscribed) : 0;
  const funnelAside = [
    failed > 0 ? `${count(failed)} email failed` : null,
    unsubscribed > 0 ? `${count(unsubscribed)} unsubscribed` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Stack component="section" className="campaign-detail-page" data-testid="campaign-detail-page">
      <PageHeader
        back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }}
        title={data.name}
        actions={
          isEditable(data) && (
            <Button
              variant="contained"
              component={RouterLink}
              to={`${base}/${toShortId(data.id)}/edit`}
              data-testid="edit-campaign-button"
            >
              Edit
            </Button>
          )
        }
      >
        <Stack direction="row" className="facts">
          <StatusDot
            label={campaignStatusLabel(data.status)}
            tone={campaignStatusTone(data.status)}
            testId="campaign-status"
          />
          <Typography variant="body2" className="muted">
            {[admin ? data.clinicName : null, when, data.subject].filter(Boolean).join(' · ')}
          </Typography>
        </Stack>
      </PageHeader>
      {stats.isError && (
        <ErrorState
          message={campaignErrorMessage(stats.error, 'The numbers could not be loaded.')}
          onRetry={() => void stats.refetch()}
        />
      )}
      {stats.isPending && <LoadingState label="Loading numbers" />}
      {s && funnel && timeline && (
        <Stack className="charts" data-testid="campaign-stats">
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
                cells: [item.label, count(item.count), formatRate(item.share)],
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
                cells: [item.label, count(item.count), formatRate(item.share)],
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
            empty={links.length === 0 ? (sent ? 'No clicks yet.' : NOT_SENT) : null}
            table={{
              columns: ['Link', 'Clicks', 'People'],
              rows: s.links.map((link) => ({
                key: link.url,
                cells: [linkLabel(link.url), count(Number(link.clicks)), count(Number(link.uniqueClickers))],
              })),
            }}
          >
            <RankedBars
              items={links}
              label="Clicks per link"
              testId="campaign-links"
              formatShare={formatRate}
            />
          </ChartCard>
          <ChartCard
            figure="campaign-timeline"
            title="Over time"
            aside="Hourly for the first two days, then daily"
            highlighted={false}
            wide
            empty={hasActivity(s) ? null : sent ? 'No opens or clicks yet.' : NOT_SENT}
            table={{
              columns: ['Time', ...timeline.series.map((series) => series.label)],
              rows: timeline.categories.map((category, index) => ({
                key: category,
                cells: [
                  timeline.titles[index] ?? category,
                  ...timeline.series.map((series) => count(series.values[index] ?? 0)),
                ],
              })),
            }}
          >
            <BarChart
              categories={timeline.categories}
              tooltipTitles={timeline.titles}
              series={timeline.series}
              formatValue={count}
              label="Opens, reads and clicks over time"
              testId="campaign-timeline"
            />
          </ChartCard>
        </Stack>
      )}
    </Stack>
  );
}

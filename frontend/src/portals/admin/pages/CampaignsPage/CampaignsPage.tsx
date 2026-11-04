import './CampaignsPage.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { Link as RouterLink, useSearchParams } from 'react-router';
import type { CampaignResponse, CampaignStatus } from '../../../../api/generated/campaigns';
import { formatDate } from '../../../../lib/format';
import { useAuth } from '../../../../auth/useAuth';
import { DataTable } from '../../../../components/DataTable';
import type { Column } from '../../../../components/DataTable/DataTable.types';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { StatusDot } from '../../../../components/StatusDot';
import {
  CAMPAIGN_STATUSES,
  campaignErrorMessage,
  campaignsBase,
  campaignStatusLabel,
  campaignStatusTone,
  formatRate,
  isEditable,
  ratio,
} from '../../../../lib/campaigns';
import { toShortId, toUuid } from '../../../../lib/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { listAllClinicsOptions } from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { listCampaignsOptions } from '../../../../api/generated/campaigns/@tanstack/react-query.gen';
import type { RateName, Rates } from './CampaignsPage.types';

function when(campaign: CampaignResponse): string {
  return campaign.sentAt ?? campaign.scheduledAt ?? campaign.updatedAt;
}

function rates(campaign: CampaignResponse): Rates {
  const people = campaign.summary.people;
  const recipients = Number(people.recipients);
  return {
    delivered: Number(people.delivered),
    opened: ratio(Number(people.opened), recipients),
    clicked: ratio(Number(people.clicked), recipients),
  };
}

function rateText(campaign: CampaignResponse, key: RateName): string {
  const r = rates(campaign);
  return r.delivered > 0 ? formatRate(r[key]) : '–';
}

export function CampaignsPage() {
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const [params] = useSearchParams();
  const clinics = useQuery({ ...listAllClinicsOptions(), enabled: admin });
  const clinicParam = params.get('clinic');
  const statusParam = params.get('status');
  const status: CampaignStatus | undefined = CAMPAIGN_STATUSES.find((s) => s === statusParam);
  const realClinics = (clinics.data ?? []).filter((c) => !c.demoSandbox);
  const realIds = new Set(realClinics.map((c) => c.id));
  const clinicId = admin && clinicParam ? toUuid(clinicParam) : undefined;
  const campaigns = useQuery({
    ...listCampaignsOptions({ query: { ...(clinicId ? { clinicId } : {}), ...(status ? { status } : {}) } }),
    enabled: !admin || clinics.isSuccess,
    placeholderData: keepPreviousData,
    select: (page) => page.items,
  });
  const rows = (campaigns.data ?? []).filter((c) => !admin || realIds.has(c.clinicId));
  const href = (campaign: CampaignResponse) =>
    isEditable(campaign) ? `${base}/${toShortId(campaign.id)}/edit` : `${base}/${toShortId(campaign.id)}`;
  const newHref = clinicParam ? `${base}/new?clinic=${clinicParam}` : `${base}/new`;

  const columns: Column<CampaignResponse>[] = [
    {
      key: 'name',
      header: 'Campaign',
      render: (c) => (
        <Typography variant="body2" className="name">
          {c.name}
        </Typography>
      ),
      sortValue: (c) => c.name,
    },
    ...(admin
      ? [
          {
            key: 'clinic',
            header: 'Clinic',
            render: (c: CampaignResponse) => c.clinicName ?? '',
            sortValue: (c: CampaignResponse) => c.clinicName ?? '',
            hideOnNarrow: true,
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <StatusDot
          label={campaignStatusLabel(c.status)}
          tone={campaignStatusTone(c.status)}
          testId="campaign-status"
        />
      ),
      sortValue: (c) => c.status,
    },
    {
      key: 'date',
      header: 'Date',
      render: (c) => formatDate(when(c)),
      sortValue: (c) => when(c),
    },
    {
      key: 'recipients',
      header: 'Recipients',
      align: 'right',
      render: (c) => Number(c.summary.recipients),
      sortValue: (c) => Number(c.summary.recipients),
    },
    {
      key: 'opened',
      header: 'Opened',
      align: 'right',
      render: (c) => rateText(c, 'opened'),
      sortValue: (c) => rates(c).opened,
    },
    {
      key: 'clicked',
      header: 'Clicked',
      align: 'right',
      render: (c) => rateText(c, 'clicked'),
      sortValue: (c) => rates(c).clicked,
    },
  ];

  return (
    <Stack component="section" className="campaigns-page" data-testid="campaigns-page">
      <PageHeader
        title="Campaigns"
        actions={
          <Button
            variant="contained"
            component={RouterLink}
            to={newHref}
            startIcon={<AddIcon />}
            data-testid="new-campaign-button"
          >
            New campaign
          </Button>
        }
      />
      {(campaigns.isPending || (admin && clinics.isPending)) && <LoadingState label="Loading campaigns" />}
      {(campaigns.isError || clinics.isError) && (
        <ErrorState
          message={campaignErrorMessage(campaigns.error, 'Campaigns could not be loaded.')}
          onRetry={() => void campaigns.refetch()}
        />
      )}
      {campaigns.data && (
        <DataTable
          rows={rows}
          columns={columns}
          getRowId={(c) => c.id}
          rowHref={href}
          searchText={(c) => `${c.name} ${c.subject} ${c.clinicName ?? ''}`}
          searchPlaceholder="Search campaigns"
          defaultSort={{ key: 'date', direction: 'desc' }}
          emptyMessage={status || clinicId ? 'No campaigns match' : 'No campaigns yet'}
          testId="campaigns-table"
          rowTestId="campaign-row"
          toolbar={
            <Stack direction="row" className="filters">
              {admin && (
                <FilterMenu
                  param="clinic"
                  label="Clinic"
                  allLabel="All clinics"
                  options={realClinics.map((c) => ({ value: toShortId(c.id), label: c.name }))}
                  testId="campaigns-clinic-filter"
                />
              )}
              <FilterMenu
                param="status"
                label="Status"
                allLabel="Every status"
                options={CAMPAIGN_STATUSES.map((s) => ({ value: s, label: campaignStatusLabel(s) }))}
                testId="campaigns-status-filter"
              />
            </Stack>
          }
          phoneCard={(c) => (
            <Stack className="campaign-card">
              <Stack direction="row" className="line">
                <Typography className="name">{c.name}</Typography>
                <StatusDot label={campaignStatusLabel(c.status)} tone={campaignStatusTone(c.status)} />
              </Stack>
              <Typography variant="body2" className="muted">
                {[
                  admin ? c.clinicName : null,
                  formatDate(when(c)),
                  `${Number(c.summary.recipients)} recipients`,
                  rates(c).delivered > 0
                    ? `${rateText(c, 'opened')} opened · ${rateText(c, 'clicked')} clicked`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Typography>
            </Stack>
          )}
        />
      )}
    </Stack>
  );
}

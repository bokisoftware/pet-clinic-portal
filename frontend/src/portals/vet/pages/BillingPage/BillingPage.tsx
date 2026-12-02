import './BillingPage.css';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { InvoiceSummaryResponse } from '../../../../api/generated';
import {
  getRevenueSummaryOptions,
  listInvoicesOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { DataTable } from '../../../../components/ui/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { SettingsSection } from '../../../../components/ui/SettingsSection';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { formatCents, formatDate } from '../../../../utils/format';
import { DEFAULT_CURRENCY } from '../../../../utils/format';
import { ALL_INVOICE_STATUSES, invoiceLabel, invoiceStatus } from '../../../../utils/invoices';
import { BILLING_PAGE_SIZE } from '../../lib/invoices';
import { RevenueSection } from './RevenueSection';
import type { AnalyticsPeriod } from '../../../../api/generated';
import { vetPath } from '../../../../app/paths';
import { periodDates } from '../../../../components/ui/PeriodPicker/PeriodPicker.helpers';

export const REVENUE_PERIOD: AnalyticsPeriod = '12m';

function invoiceHref(invoice: InvoiceSummaryResponse): string {
  return vetPath.patient(invoice.petId, 'invoices', invoice.id);
}

function useRevenueRange() {
  const [params] = useSearchParams();
  return { range: periodDates(params, REVENUE_PERIOD, 0) };
}

export function BillingPage() {
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status = ALL_INVOICE_STATUSES.find((option) => option === statusParam);
  const page = Math.max(1, Number(params.get('page') ?? '1'));
  const columns: Column<InvoiceSummaryResponse>[] = [
    {
      key: 'number',
      header: 'Invoice',
      render: (invoice) => (
        <Link component={RouterLink} to={invoiceHref(invoice)} className="number mono">
          {invoice.number}
        </Link>
      ),
    },
    { key: 'patient', header: 'Patient', render: (invoice) => invoice.petName },
    { key: 'date', header: 'Date', render: (invoice) => formatDate(invoice.issuedAt ?? invoice.createdAt) },
    {
      key: 'status',
      header: 'Status',
      render: (invoice) => <StatusDot {...invoiceStatus(invoice.status, 'vet')} />,
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (invoice) => (
        <span className="amount">{formatCents(invoice.totalCents, invoice.currency)}</span>
      ),
    },
  ];
  const invoices = useQuery({
    ...listInvoicesOptions({ query: { ...(status ? { status } : {}), page, pageSize: BILLING_PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
  const { range } = useRevenueRange();
  const summary = useQuery({
    ...getRevenueSummaryOptions({ query: range }),
    placeholderData: keepPreviousData,
  });
  const totals = summary.data?.totals[0];
  const currency = totals?.currency ?? DEFAULT_CURRENCY;

  const statusFilter = (
    <TextField
      select
      size="small"
      hiddenLabel
      value={status ?? ''}
      onChange={(event) => set('status', event.target.value || null)}
      slotProps={{
        select: { displayEmpty: true },
        htmlInput: { 'aria-label': 'Status', 'data-testid': 'invoice-status-filter' },
      }}
      className="status-filter"
    >
      <MenuItem value="">All invoices</MenuItem>
      {ALL_INVOICE_STATUSES.map((option) => (
        <MenuItem key={option} value={option}>
          {invoiceLabel(option, 'vet')}
        </MenuItem>
      ))}
    </TextField>
  );

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  }

  return (
    <Stack className="billing-page" data-testid="billing-page">
      <PageHeader title="Billing" />
      <Stack direction="row" className="overview">
        <RevenueSection currency={currency} months={summary.data?.months} />
        <SettingsSection id="outstanding" title="Outstanding" className="outstanding">
          {totals && (
            <Stack className="figures">
              <Typography variant="h4" component="p" data-testid="outstanding-total">
                {formatCents(totals.outstandingCents, currency)}
              </Typography>
              <Typography variant="body2" className="secondary">
                Issued {formatCents(totals.issuedCents, currency)} · Paid{' '}
                {formatCents(totals.paidCents, currency)}
              </Typography>
              {(summary.data?.countsByStatus.draft ?? 0) > 0 && (
                <Link component="button" className="drafts" onClick={() => set('status', 'draft')}>
                  {summary.data?.countsByStatus.draft ?? 0} drafts to issue
                </Link>
              )}
            </Stack>
          )}
        </SettingsSection>
      </Stack>
      <QueryView query={invoices} loading="Loading invoices" error="Invoices could not be loaded.">
        {(listed) => (
          <DataTable
            rows={listed.items}
            total={listed.total}
            pageSize={BILLING_PAGE_SIZE}
            columns={columns}
            getRowId={(invoice) => invoice.id}
            toolbar={statusFilter}
            emptyMessage="No invoices"
            testId="invoices-table"
            rowTestId="invoice-row"
            rowHref={invoiceHref}
            phoneCard={(invoice) => (
              <Stack className="invoice-card">
                <Stack direction="row" className="line">
                  <Typography className="number">{invoice.number}</Typography>
                  <Typography className="amount">
                    {formatCents(invoice.totalCents, invoice.currency)}
                  </Typography>
                </Stack>
                <Stack direction="row" className="line">
                  <Typography variant="body2" className="muted">
                    {invoice.petName} · {formatDate(invoice.issuedAt ?? invoice.createdAt)}
                  </Typography>
                  <StatusDot {...invoiceStatus(invoice.status, 'vet')} />
                </Stack>
              </Stack>
            )}
          />
        )}
      </QueryView>
    </Stack>
  );
}

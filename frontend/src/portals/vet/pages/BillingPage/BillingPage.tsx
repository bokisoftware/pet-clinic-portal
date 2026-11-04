import './BillingPage.css';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { formatCents } from '../../../../lib/format';
import type { InvoiceStatus, InvoiceSummaryResponse } from '../../../../api/generated/billing';
import { formatDate } from '../../../../lib/format';
import { EmptyState } from '../../../../components/EmptyState';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { SettingsSection } from '../../../../components/SettingsSection';
import { StatusDot } from '../../../../components/StatusDot';
import type { Tone } from '../../../../lib/status.types';
import { toShortId } from '../../../../lib/ids';
import { RevenueChart } from './RevenueChart';
import { usePhone } from '../../../../lib/usePhone';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getRevenueSummaryOptions,
  listInvoicesOptions,
} from '../../../../api/generated/billing/@tanstack/react-query.gen';
import { BILLING_PAGE_SIZE } from '../../lib/invoices';

const STATUSES: { value: InvoiceStatus; label: string; tone: Tone }[] = [
  { value: 'draft', label: 'Draft', tone: 'neutral' },
  { value: 'issued', label: 'Issued', tone: 'warning' },
  { value: 'paid', label: 'Paid', tone: 'success' },
  { value: 'void', label: 'Void', tone: 'neutral' },
];

export function invoiceTone(status: InvoiceStatus): Tone {
  return STATUSES.find((s) => s.value === status)?.tone ?? 'neutral';
}

function isoMonthsAgo(months: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

function invoiceHref(invoice: InvoiceSummaryResponse): string {
  return `/clinic/patients/${toShortId(invoice.petId)}?tab=invoices&invoice=${invoice.id}`;
}

export function BillingPage() {
  const phone = usePhone();
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status = STATUSES.find((s) => s.value === statusParam)?.value;
  const page = Math.max(1, Number(params.get('page') ?? '1'));
  const invoices = useQuery({
    ...listInvoicesOptions({ query: { ...(status ? { status } : {}), page, pageSize: BILLING_PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
  const summary = useQuery(
    getRevenueSummaryOptions({ query: { from: isoMonthsAgo(5), to: new Date().toISOString().slice(0, 10) } }),
  );
  const totals = summary.data?.totals[0];
  const currency = totals?.currency ?? 'EUR';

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
        <SettingsSection id="revenue" title="Last six months" className="revenue">
          {summary.data && (
            <RevenueChart
              currency={currency}
              months={summary.data.months
                .filter((m) => m.currency === currency)
                .map((m) => ({
                  month: m.month,
                  issuedCents: Number(m.issuedCents),
                  paidCents: Number(m.paidCents),
                }))}
            />
          )}
        </SettingsSection>
        <SettingsSection id="outstanding" title="Outstanding" className="outstanding">
          {totals && (
            <Stack className="figures">
              <Typography variant="h4" component="p" data-testid="outstanding-total">
                {formatCents(Number(totals.outstandingCents), currency)}
              </Typography>
              <Typography variant="body2" className="secondary">
                Issued {formatCents(Number(totals.issuedCents), currency)} · Paid{' '}
                {formatCents(Number(totals.paidCents), currency)}
              </Typography>
              {Number(summary.data?.countsByStatus.draft ?? 0) > 0 && (
                <Link component="button" className="drafts" onClick={() => set('status', 'draft')}>
                  {Number(summary.data?.countsByStatus.draft ?? 0)} drafts to issue
                </Link>
              )}
            </Stack>
          )}
        </SettingsSection>
      </Stack>
      <Stack direction="row" className="toolbar">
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
          {STATUSES.map((s) => (
            <MenuItem key={s.value} value={s.value}>
              {s.label}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {invoices.isPending && <LoadingState label="Loading invoices" />}
      {invoices.isError && (
        <ErrorState message="Invoices could not be loaded." onRetry={() => void invoices.refetch()} />
      )}
      {invoices.data &&
        (invoices.data.items.length === 0 ? (
          <Paper variant="outlined">
            <EmptyState message="No invoices" />
          </Paper>
        ) : phone ? (
          <Paper variant="outlined" className="invoice-cards" data-testid="invoices-table">
            {invoices.data.items.map((invoice) => (
              <Link
                key={invoice.id}
                component={RouterLink}
                to={invoiceHref(invoice)}
                underline="none"
                className="invoice-card"
                data-testid="invoice-row"
              >
                <Stack direction="row" className="line">
                  <Typography className="number">{invoice.number}</Typography>
                  <Typography className="amount">
                    {formatCents(Number(invoice.totalCents), invoice.currency)}
                  </Typography>
                </Stack>
                <Stack direction="row" className="line">
                  <Typography variant="body2" className="muted">
                    {invoice.petName} · {formatDate(invoice.issuedAt ?? invoice.createdAt)}
                  </Typography>
                  <StatusDot label={invoice.status} tone={invoiceTone(invoice.status)} />
                </Stack>
              </Link>
            ))}
            <TablePagination
              component="div"
              count={Number(invoices.data.total)}
              page={page - 1}
              rowsPerPage={BILLING_PAGE_SIZE}
              rowsPerPageOptions={[BILLING_PAGE_SIZE]}
              onPageChange={(_, next: number) => set('page', next === 0 ? null : String(next + 1))}
            />
          </Paper>
        ) : (
          <TableContainer component={Paper} variant="outlined" className="table-scroll">
            <Table size="small" data-testid="invoices-table">
              <TableHead>
                <TableRow>
                  <TableCell>Invoice</TableCell>
                  <TableCell>Patient</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Total</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {invoices.data.items.map((invoice) => (
                  <TableRow key={invoice.id} hover data-testid="invoice-row">
                    <TableCell>
                      <Link component={RouterLink} to={invoiceHref(invoice)} className="number">
                        {invoice.number}
                      </Link>
                    </TableCell>
                    <TableCell>{invoice.petName}</TableCell>
                    <TableCell>{formatDate(invoice.issuedAt ?? invoice.createdAt)}</TableCell>
                    <TableCell>
                      <StatusDot label={invoice.status} tone={invoiceTone(invoice.status)} />
                    </TableCell>
                    <TableCell align="right" className="amount">
                      {formatCents(Number(invoice.totalCents), invoice.currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={Number(invoices.data.total)}
              page={page - 1}
              rowsPerPage={BILLING_PAGE_SIZE}
              rowsPerPageOptions={[BILLING_PAGE_SIZE]}
              onPageChange={(_, next: number) => set('page', next === 0 ? null : String(next + 1))}
            />
          </TableContainer>
        ))}
    </Stack>
  );
}

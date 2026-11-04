import './RevenuePanel.css';
import { formatCents } from '../../../../../../lib/format';
import { EmptyState } from '../../../../../../components/EmptyState';
import { ErrorState } from '../../../../../../components/ErrorState';
import { LoadingState } from '../../../../../../components/LoadingState';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import { getRevenueSummaryOptions } from '../../../../../../api/generated/billing/@tanstack/react-query.gen';
import type { Props } from './RevenuePanel.types';

const MONTH_FORMAT = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' });
const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function monthDate(month: string): Date {
  return new Date(`${month}-01T00:00:00Z`);
}

export function RevenuePanel({ clinicId }: Props) {
  const revenue = useQuery(getRevenueSummaryOptions({ query: { clinicId } }));
  const totals = revenue.data?.totals[0];
  const currency = totals?.currency ?? 'EUR';
  const months = (revenue.data?.months ?? []).filter((m) => m.currency === currency);
  const compact = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  });

  return (
    <OverviewPanel
      className="revenue-panel"
      title="Revenue"
      testId="revenue-panel"
      aside={totals ? `${formatCents(Number(totals.outstandingCents), currency)} outstanding` : undefined}
    >
      {revenue.isPending && <LoadingState label="Loading revenue" />}
      {revenue.isError && (
        <ErrorState message="Revenue could not be loaded." onRetry={() => void revenue.refetch()} />
      )}
      {revenue.isSuccess && months.length === 0 && (
        <EmptyState message="No invoices in the last 12 months." />
      )}
      {revenue.isSuccess && months.length > 0 && (
        <BarChart
          label="Issued and paid per month"
          testId="revenue-chart"
          categories={months.map((m) => MONTH_FORMAT.format(monthDate(m.month)))}
          tooltipTitles={months.map((m) => MONTH_YEAR_FORMAT.format(monthDate(m.month)))}
          series={[
            {
              key: 'issued',
              label: 'Issued',
              tone: 'muted',
              values: months.map((m) => Number(m.issuedCents)),
            },
            { key: 'paid', label: 'Paid', tone: 'primary', values: months.map((m) => Number(m.paidCents)) },
          ]}
          formatValue={(cents) => formatCents(cents, currency)}
          formatTick={(cents) => compact.format(cents / 100)}
        />
      )}
    </OverviewPanel>
  );
}

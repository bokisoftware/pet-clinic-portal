import './RevenuePanel.css';
import { formatCents } from '../../../../../../lib/format';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import { getRevenueSummaryOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './RevenuePanel.types';
import { MONTH_FORMAT, MONTH_YEAR_FORMAT } from './RevenuePanel.constants';
import { monthDate } from './RevenuePanel.helpers';

export function RevenuePanel({ clinicId }: Props) {
  const revenue = useQuery(getRevenueSummaryOptions({ query: { clinicId } }));
  const totals = revenue.data?.totals[0];
  const currency = totals?.currency ?? 'EUR';
  const months = (revenue.data?.months ?? []).filter((month) => month.currency === currency);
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
      aside={totals ? `${formatCents(totals.outstandingCents, currency)} outstanding` : undefined}
    >
      <QueryView
        query={revenue}
        loading="Loading revenue"
        error="Revenue could not be loaded."
        isEmpty={() => months.length === 0}
        empty={<EmptyState message="No invoices in the last 12 months." />}
      >
        {() => (
          <BarChart
            label="Issued and paid per month"
            testId="revenue-chart"
            categories={months.map((month) => MONTH_FORMAT.format(monthDate(month.month)))}
            tooltipTitles={months.map((month) => MONTH_YEAR_FORMAT.format(monthDate(month.month)))}
            series={[
              {
                key: 'issued',
                label: 'Issued',
                tone: 'muted',
                values: months.map((month) => month.issuedCents),
              },
              { key: 'paid', label: 'Paid', tone: 'primary', values: months.map((month) => month.paidCents) },
            ]}
            formatValue={(cents) => formatCents(cents, currency)}
            formatTick={(cents) => compact.format(cents / 100)}
          />
        )}
      </QueryView>
    </OverviewPanel>
  );
}

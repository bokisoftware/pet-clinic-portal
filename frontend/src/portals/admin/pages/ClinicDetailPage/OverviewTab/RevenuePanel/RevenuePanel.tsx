import './RevenuePanel.css';
import { DEFAULT_CURRENCY } from '../../../../../../lib/format.constants';
import { formatCalendar, formatCents } from '../../../../../../lib/format';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { DEFAULT_PERIOD } from '../../../../../../components/ui/PeriodToggle/PeriodToggle.constants';
import { periodDates } from '../../../../../../components/ui/PeriodToggle/PeriodToggle.helpers';
import { getRevenueSummaryOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './RevenuePanel.types';

export function RevenuePanel({ clinicId }: Props) {
  const [params] = useSearchParams();
  const revenue = useQuery({
    ...getRevenueSummaryOptions({ query: { clinicId, ...periodDates(params, DEFAULT_PERIOD, 0) } }),
    placeholderData: keepPreviousData,
  });
  const totals = revenue.data?.totals[0];
  const currency = totals?.currency ?? DEFAULT_CURRENCY;
  const months = (revenue.data?.months ?? []).filter((month) => month.currency === currency);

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
        empty={<EmptyState message="No invoices in these months." />}
      >
        {() => (
          <BarChart
            label="Issued and paid per month"
            testId="revenue-chart"
            categories={months.map((month) => formatCalendar(`${month.month}-01`, 'month'))}
            tooltipTitles={months.map((month) => formatCalendar(`${month.month}-01`, 'monthYear'))}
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
            formatTick={(cents) => formatCents(cents, currency, 'compact')}
          />
        )}
      </QueryView>
    </OverviewPanel>
  );
}

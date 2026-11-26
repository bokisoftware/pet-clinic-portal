import './RevenuePanel.css';
import { DEFAULT_CURRENCY } from '../../../../../../lib/format.constants';
import { formatCalendar, formatCents } from '../../../../../../lib/format';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';
import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { DateRangeFilter } from '../../../../../../components/ui/DateRangeFilter';
import type { DateRange } from '../../../../../../components/ui/DateRangeFilter/DateRangeFilter.types';
import { getRevenueSummaryOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './RevenuePanel.types';

export function RevenuePanel({ clinicId }: Props) {
  const [range, setRange] = useState<DateRange>({ from: null, to: null });
  const today = new Date().toISOString().slice(0, 10);
  const revenue = useQuery({
    ...getRevenueSummaryOptions({
      query: range.from && range.to ? { clinicId, from: range.from, to: range.to } : { clinicId },
    }),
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
      <DateRangeFilter
        from={range.from}
        to={range.to}
        max={today}
        onChange={setRange}
        testId="revenue-range"
      />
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

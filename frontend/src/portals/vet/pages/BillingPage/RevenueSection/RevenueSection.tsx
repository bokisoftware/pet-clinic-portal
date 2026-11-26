import './RevenueSection.css';
import { DateRangeFilter } from '../../../../../components/ui/DateRangeFilter';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { RevenueChart } from '../RevenueChart';
import type { Props } from './RevenueSection.types';

export function RevenueSection({ range, today, onRange, currency, months }: Props) {
  return (
    <SettingsSection
      id="revenue"
      title="Revenue"
      className="revenue revenue-section"
      actions={
        <DateRangeFilter
          from={range.from}
          to={range.to}
          max={today}
          onChange={onRange}
          testId="billing-range"
        />
      }
    >
      {months && (
        <RevenueChart
          currency={currency}
          months={months
            .filter((month) => month.currency === currency)
            .map((month) => ({
              month: month.month,
              issuedCents: month.issuedCents,
              paidCents: month.paidCents,
            }))}
        />
      )}
    </SettingsSection>
  );
}

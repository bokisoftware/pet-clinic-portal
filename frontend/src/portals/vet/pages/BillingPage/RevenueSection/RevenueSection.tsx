import './RevenueSection.css';
import { PeriodPicker } from '../../../../../components/ui/PeriodPicker';
import { REVENUE_PERIOD } from '../BillingPage';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { RevenueChart } from '../RevenueChart';
import type { RevenueSummary } from '../../../../../api/generated';

export type Props = {
  currency: string;
  months: RevenueSummary['months'] | undefined;
};

export function RevenueSection({ currency, months }: Props) {
  return (
    <SettingsSection
      id="revenue"
      title="Revenue"
      className="revenue revenue-section"
      actions={<PeriodPicker defaultPeriod={REVENUE_PERIOD} endDaysAgo={0} testId="billing" />}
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

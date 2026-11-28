import './RevenueSection.css';
import { PeriodToggle } from '../../../../../components/ui/PeriodToggle';
import { REVENUE_PERIOD } from '../BillingPage.constants';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { RevenueChart } from '../RevenueChart';
import type { Props } from './RevenueSection.types';

export function RevenueSection({ currency, months }: Props) {
  return (
    <SettingsSection
      id="revenue"
      title="Revenue"
      className="revenue revenue-section"
      actions={<PeriodToggle defaultPeriod={REVENUE_PERIOD} endDaysAgo={0} testId="billing" />}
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

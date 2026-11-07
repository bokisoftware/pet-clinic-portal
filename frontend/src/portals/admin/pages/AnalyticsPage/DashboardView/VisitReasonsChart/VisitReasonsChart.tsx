import './VisitReasonsChart.css';
import { ChartCard } from '../../../../components/ChartCard';
import { RankedBars } from '../../../../components/RankedBars';
import { percent, periodLabel } from '../../AnalyticsPage.helpers';
import { formatCount } from '../../../../../../lib/format';
import { reasonItems } from '../DashboardView.helpers';

import type { ChartProps } from '../DashboardView.types';

export function VisitReasonsChart({ dashboard, highlighted }: ChartProps) {
  const reasons = dashboard.visitReasons;
  const items = reasonItems(reasons);
  return (
    <div className="visit-reasons-chart">
      <ChartCard
        figure="visit_reasons"
        title="Visit reasons"
        aside={`${formatCount(reasons.total)} visits in the last ${periodLabel(dashboard.period)}`}
        highlighted={highlighted}
        empty={reasons.total === 0 ? 'No visits in this period.' : null}
        table={{
          columns: ['Reason', 'Visits', 'Share'],
          rows: items.map((reason) => ({
            key: reason.key,
            cells: [reason.label, String(reason.count), percent(reason.share)],
          })),
        }}
      >
        <RankedBars items={items} label="Visit reasons" testId="visit-reasons" formatShare={percent} />
      </ChartCard>
    </div>
  );
}

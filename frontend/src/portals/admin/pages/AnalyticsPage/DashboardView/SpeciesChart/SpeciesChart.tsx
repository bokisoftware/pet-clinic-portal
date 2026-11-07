import './SpeciesChart.css';
import { ChartCard } from '../../../../components/ChartCard';
import { RankedBars } from '../../../../components/RankedBars';
import { percent } from '../../AnalyticsPage.helpers';
import { SPECIES_PLURAL } from '../../../../../../lib/pets';

import type { ChartProps } from '../DashboardView.types';

export function SpeciesChart({ dashboard, highlighted }: ChartProps) {
  const species = dashboard.speciesMix.items.map((item) => ({
    key: item.species,
    label: SPECIES_PLURAL[item.species],
    count: item.count,
    share: item.share,
  }));
  return (
    <div className="species-chart">
      <ChartCard
        figure="species_mix"
        title="Species"
        aside="Visits by species"
        highlighted={highlighted}
        empty={species.length === 0 ? 'No visits in this period.' : null}
        table={{
          columns: ['Species', 'Visits', 'Share'],
          rows: species.map((share) => ({
            key: share.key,
            cells: [share.label, String(share.count), percent(share.share)],
          })),
        }}
      >
        <RankedBars items={species} label="Visits by species" testId="species-mix" formatShare={percent} />
      </ChartCard>
    </div>
  );
}

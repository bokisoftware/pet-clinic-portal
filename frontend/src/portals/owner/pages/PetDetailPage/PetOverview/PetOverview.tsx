import './PetOverview.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { todayIso } from '../../../../../api/format';
import type { RecordItem } from '../../../../../api/types';
import { useOwnerWeightTrend } from '../../../../../api/hooks/useOwnerWeightTrend';
import { EmptyState } from '../../../../../components/EmptyState';
import { Panel } from '../../../components/Panel';
import { PetRecordList } from '../../../components/PetRecordList';
import { VaccinationList } from '../../../components/VaccinationList';
import { WeightChart } from '../../../components/WeightChart';
import { WeightVerdict } from '../../../components/WeightVerdict';
import { vaccinationsOf } from '../../../lib/vaccinations';
import { weightSeries } from '../../../lib/weights';

type Props = { petId: string; records: RecordItem[] };

const RECENT_SHOWN = 4;

export function PetOverview({ petId, records }: Props) {
  const trend = useOwnerWeightTrend(petId);
  const [params] = useSearchParams();
  const weights = weightSeries(records);
  const vaccinations = vaccinationsOf(records, todayIso());
  const recordsTab = new URLSearchParams(params);
  recordsTab.set('tab', 'records');

  return (
    <Box className="pet-overview" data-testid="pet-overview">
      <Panel
        title="Weight"
        testId="pet-weight"
        action={trend.data?.verdict && <WeightVerdict trend={trend.data} />}
      >
        {weights.length === 0 ? (
          <EmptyState message="No weights recorded" />
        ) : (
          <WeightChart points={weights} />
        )}
      </Panel>
      <Panel title="Vaccinations" testId="pet-vaccinations">
        {vaccinations.length === 0 ? (
          <EmptyState message="No vaccinations recorded" />
        ) : (
          <VaccinationList vaccinations={vaccinations} bookable />
        )}
      </Panel>
      <Panel
        title="Recent records"
        className="recent"
        action={
          records.length > RECENT_SHOWN && (
            <Link
              component={RouterLink}
              to={`?${recordsTab.toString()}`}
              replace
              variant="body2"
              data-testid="all-records-link"
            >
              All records
            </Link>
          )
        }
      >
        <PetRecordList records={records.slice(0, RECENT_SHOWN)} emptyMessage="No records" />
      </Panel>
    </Box>
  );
}

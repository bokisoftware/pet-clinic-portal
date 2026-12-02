import './PetOverview.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { todayIso } from '../../../../../utils/format';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { Panel } from '../../../components/Panel';
import { PetRecordList } from '../../../components/PetRecordList';
import { VaccinationList } from '../../../components/VaccinationList';
import { WeightChart } from '../../../components/WeightChart';
import { WeightVerdict } from '../../../components/WeightVerdict';
import { vaccinationsOf } from '../../../lib/vaccinations';
import { weightSeries } from '../../../lib/weights';
import { useQuery } from '@tanstack/react-query';
import { getPetWeightTrendOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import type { PetRecord } from '../../../../../api/generated';

const RECENT_SHOWN = 4;

export type Props = { petId: string; records: PetRecord[] };

export function PetOverview({ petId, records }: Props) {
  const trend = useQuery({ ...getPetWeightTrendOptions({ path: { pet_id: petId } }), retry: false });
  const [params] = useSearchParams();
  const weights = weightSeries(records);
  const vaccinations = vaccinationsOf(records, todayIso());
  const recent = records.filter((record) => record.kind !== 'weight' && record.kind !== 'vaccination');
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
          <VaccinationList vaccinations={vaccinations} />
        )}
      </Panel>
      <Panel
        title="Recent records"
        className="recent"
        action={
          records.length > Math.min(recent.length, RECENT_SHOWN) && (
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
        <PetRecordList records={recent.slice(0, RECENT_SHOWN)} emptyMessage="No records" />
      </Panel>
    </Box>
  );
}

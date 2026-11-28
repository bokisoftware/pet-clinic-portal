import './VisitRecords.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNow } from '../../../../../lib/useNow';
import { useQuery } from '@tanstack/react-query';
import { listPetRecordsOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { RecordList } from '../../../components/RecordList';
import { recordedAtVisit } from './VisitRecords.helpers';
import type { Props } from './VisitRecords.types';

export function VisitRecords({ appointment }: Props) {
  const now = useNow();
  const records = useQuery(listPetRecordsOptions({ path: { id: appointment.petId } }));
  const recorded = recordedAtVisit(records.data ?? [], appointment, now);
  if (recorded.length === 0) return null;
  return (
    <Stack className="visit-records" data-testid="visit-records">
      <Typography variant="h6" component="h2">
        Recorded at this visit
      </Typography>
      <RecordList records={recorded} itemTestId="visit-record" />
    </Stack>
  );
}

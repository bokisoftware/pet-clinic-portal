import './VisitRecords.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNow } from '../../../../../hooks/useNow';
import { useQuery } from '@tanstack/react-query';
import { listPetRecordsOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { RecordList } from '../../../components/RecordList';
import type { Appointment } from '../../../../../api/generated';
import type { PetRecord } from '../../../../../api/generated';

const BEFORE_MS = 12 * 60 * 60 * 1000;

const AFTER_MS = 24 * 60 * 60 * 1000;

function recordedAtVisit(records: PetRecord[], visit: Appointment, now: number): PetRecord[] {
  const start = Date.parse(visit.startsAt);
  const from = Math.min(start, now) - BEFORE_MS;
  return records.filter((record) => {
    const at = Date.parse(record.occurredAt);
    return !record.byOwner && at >= from && at <= start + AFTER_MS;
  });
}

export type Props = { appointment: Appointment };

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

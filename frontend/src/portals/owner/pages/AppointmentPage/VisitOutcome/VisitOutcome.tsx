import './VisitOutcome.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNow } from '../../../../../hooks/useNow';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router';
import {
  listInvoicesOptions,
  listPetRecordsOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../../app/paths';
import { PetRecordList } from '../../../components/PetRecordList';

import type { VisitProps } from '../AppointmentPage';
import type { Appointment, PetRecord } from '../../../../../api/generated';

const BEFORE_MS = 12 * 60 * 60 * 1000;

const AFTER_MS = 24 * 60 * 60 * 1000;

function fromVisit(records: PetRecord[], visit: Appointment, now: number): PetRecord[] {
  const start = Date.parse(visit.startsAt);
  const from = Math.min(start, now) - BEFORE_MS;
  return records.filter((record) => {
    const at = Date.parse(record.occurredAt);
    return !record.byOwner && at >= from && at <= start + AFTER_MS;
  });
}

export function VisitOutcome({ appointment }: VisitProps) {
  const now = useNow();
  const { clinicSlug = '' } = useParams();
  const records = useQuery(listPetRecordsOptions({ path: { id: appointment.petId } }));
  const invoices = useQuery(listInvoicesOptions({ query: { petId: appointment.petId, pageSize: 100 } }));
  const invoice = invoices.data?.items.find((candidate) => candidate.appointmentId === appointment.id);
  return (
    <Stack className="visit-outcome" data-testid="visit-outcome">
      <Typography variant="h6" component="h2">
        From this visit
      </Typography>
      <PetRecordList
        records={fromVisit(records.data ?? [], appointment, now)}
        emptyMessage="Nothing was added to the records at this visit."
      />
      {invoice && invoice.status !== 'draft' && (
        <Button
          className="invoice"
          variant="outlined"
          component={RouterLink}
          to={ownerPath.invoice(clinicSlug, invoice.id)}
          data-testid="visit-invoice"
        >
          Invoice {invoice.number}
        </Button>
      )}
    </Stack>
  );
}

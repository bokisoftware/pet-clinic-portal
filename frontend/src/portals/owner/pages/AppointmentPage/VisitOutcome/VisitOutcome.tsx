import './VisitOutcome.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNow } from '../../../../../lib/useNow';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router';
import {
  listInvoicesOptions,
  listPetRecordsOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../../app/paths';
import { PetRecordList } from '../../../components/PetRecordList';
import { fromVisit } from './VisitOutcome.helpers';
import type { Props } from './VisitOutcome.types';

export function VisitOutcome({ appointment }: Props) {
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

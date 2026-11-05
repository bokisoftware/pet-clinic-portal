import './PetInvoices.css';
import Box from '@mui/material/Box';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../components/ui/LoadingState';
import { InvoiceTable } from '../../../components/InvoiceTable';
import { useQuery } from '@tanstack/react-query';
import { listPetInvoicesOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './PetInvoices.types';

export function PetInvoices({ petId }: Props) {
  const invoices = useQuery(listPetInvoicesOptions({ path: { petId } }));
  return (
    <Box className="pet-invoices">
      {invoices.isPending && <LoadingState label="Loading invoices" />}
      {invoices.isError && (
        <ErrorState message="Invoices could not be loaded." onRetry={() => void invoices.refetch()} />
      )}
      {invoices.isSuccess && (
        <InvoiceTable
          invoices={invoices.data}
          showPet={false}
          searchable={false}
          emptyMessage="No invoices"
          testId="pet-invoices"
        />
      )}
    </Box>
  );
}

import './PetInvoices.css';
import Box from '@mui/material/Box';
import { useOwnerInvoices } from '../../../../../api/hooks/useOwnerInvoices';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { InvoiceTable } from '../../../components/InvoiceTable';

type Props = { petId: string };

export function PetInvoices({ petId }: Props) {
  const invoices = useOwnerInvoices(petId);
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

import './PetInvoices.css';
import Box from '@mui/material/Box';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { InvoiceTable } from '../../../components/InvoiceTable';
import { useQuery } from '@tanstack/react-query';
import { listInvoicesOptions } from '../../../../../api/generated/billing/@tanstack/react-query.gen';
import { OWNER_PAGE_SIZE } from '../../../lib/invoices';
import type { Props } from './PetInvoices.types';

export function PetInvoices({ petId }: Props) {
  const invoices = useQuery({
    ...listInvoicesOptions({ query: { petId, pageSize: OWNER_PAGE_SIZE } }),
    select: (page) => page.items,
  });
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

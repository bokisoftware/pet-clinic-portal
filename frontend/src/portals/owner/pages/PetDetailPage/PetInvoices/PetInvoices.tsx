import './PetInvoices.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import { InvoiceTable } from '../../../components/InvoiceTable';
import { useQuery } from '@tanstack/react-query';
import { listPetInvoicesOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './PetInvoices.types';

export function PetInvoices({ petId }: Props) {
  const invoices = useQuery(listPetInvoicesOptions({ path: { petId } }));
  return (
    <Box className="pet-invoices">
      <QueryView query={invoices} loading="Loading invoices" error="Invoices could not be loaded.">
        {(loadedInvoices) => (
          <InvoiceTable
            invoices={loadedInvoices}
            showPet={false}
            searchable={false}
            emptyMessage="No invoices"
            testId="pet-invoices"
          />
        )}
      </QueryView>
    </Box>
  );
}

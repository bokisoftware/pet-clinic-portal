import './InvoicesPage.css';
import Box from '@mui/material/Box';
import { useSearchParams } from 'react-router';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { toShortId, toUuid } from '../../../../lib/ids';
import { FilterSelect } from '../../components/FilterSelect';
import { InvoiceTable } from '../../components/InvoiceTable';
import { INVOICE_STATUSES, invoiceLabel, OWNER_PAGE_SIZE } from '../../lib/invoices';
import { useQuery } from '@tanstack/react-query';
import { listPetsOptions } from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { listInvoicesOptions } from '../../../../api/generated/billing/@tanstack/react-query.gen';

export function InvoicesPage() {
  const [params] = useSearchParams();
  const invoices = useQuery({
    ...listInvoicesOptions({ query: { pageSize: OWNER_PAGE_SIZE } }),
    select: (page) => page.items,
  });
  const pets = useQuery(listPetsOptions());
  const petFilter = toUuid(params.get('pet') ?? '');
  const statusFilter = params.get('status') ?? '';
  const all = invoices.data ?? [];
  const rows = all.filter(
    (invoice) =>
      (!petFilter || invoice.petId === petFilter) && (!statusFilter || invoice.status === statusFilter),
  );
  const petsList = pets.data ?? [];
  const statuses = INVOICE_STATUSES.filter((status) => all.some((invoice) => invoice.status === status));

  return (
    <Box component="section" className="invoices-page" data-testid="invoices-page">
      <PageHeader title="Invoices" />
      {invoices.isPending && <LoadingState label="Loading invoices" />}
      {invoices.isError && (
        <ErrorState message="Invoices could not be loaded." onRetry={() => void invoices.refetch()} />
      )}
      {invoices.isSuccess && (
        <InvoiceTable
          invoices={rows}
          showPet
          searchable
          emptyMessage="No invoices"
          testId="invoices"
          toolbar={
            <>
              {petsList.length > 1 && (
                <FilterSelect
                  param="pet"
                  label="Pet"
                  options={petsList.map((pet) => ({ value: toShortId(pet.id), label: pet.name }))}
                  testId="invoices-pet-filter"
                />
              )}
              {statuses.length > 1 && (
                <FilterSelect
                  param="status"
                  label="Status"
                  options={statuses.map((status) => ({ value: status, label: invoiceLabel(status) }))}
                  testId="invoices-status-filter"
                />
              )}
            </>
          }
        />
      )}
    </Box>
  );
}

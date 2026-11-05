import './AppointmentInvoice.css';
import Paper from '@mui/material/Paper';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../components/ui/LoadingState';
import { InvoiceView } from '../../../components/InvoiceView';
import { useQuery } from '@tanstack/react-query';
import {
  getInvoiceOptions,
  listPetInvoicesOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './AppointmentInvoice.types';
import { POLL_MS, POLL_ATTEMPTS } from './AppointmentInvoice.constants';

export function AppointmentInvoice({ appointmentId, petId }: Props) {
  const invoices = useQuery({
    ...listPetInvoicesOptions({ path: { petId } }),
    refetchInterval: (query) =>
      !query.state.data?.some((item) => item.appointmentId === appointmentId) &&
      query.state.dataUpdateCount <= POLL_ATTEMPTS
        ? POLL_MS
        : false,
  });
  const summary = invoices.data?.find((invoice) => invoice.appointmentId === appointmentId);
  const invoice = useQuery({
    ...getInvoiceOptions({ path: { id: summary?.id ?? '' } }),
    enabled: summary !== undefined,
  });
  const waiting = invoices.isSuccess && !summary;

  return (
    <Paper variant="outlined" className="appointment-invoice" data-testid="appointment-invoice">
      {(invoices.isPending || (summary && invoice.isPending)) && <LoadingState label="Loading invoice" />}
      {invoices.isError && (
        <ErrorState message="Invoices could not be loaded." onRetry={() => void invoices.refetch()} />
      )}
      {invoice.isError && (
        <ErrorState message="This invoice could not be loaded." onRetry={() => void invoice.refetch()} />
      )}
      {waiting && <EmptyState message="No invoice" testId="appointment-no-invoice" />}
      {invoice.data && <InvoiceView invoice={invoice.data} />}
    </Paper>
  );
}

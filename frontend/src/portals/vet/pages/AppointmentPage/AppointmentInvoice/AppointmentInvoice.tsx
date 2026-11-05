import './AppointmentInvoice.css';
import { useEffect } from 'react';
import Paper from '@mui/material/Paper';
import { EmptyState } from '../../../../../components/EmptyState';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { InvoiceView } from '../../../components/InvoiceView';
import { useQuery } from '@tanstack/react-query';
import { getInvoiceOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { petInvoicesQuery } from '../../../lib/queries';
import type { Props } from './AppointmentInvoice.types';
import { POLL_MS, POLL_ATTEMPTS } from './AppointmentInvoice.constants';

export function AppointmentInvoice({ appointmentId, petId }: Props) {
  const invoices = useQuery(petInvoicesQuery(petId));
  const summary = invoices.data?.find((invoice) => invoice.appointmentId === appointmentId);
  const invoice = useQuery({
    ...getInvoiceOptions({ path: { id: summary?.id ?? '' } }),
    enabled: summary !== undefined,
  });
  const waiting = invoices.isSuccess && !summary;
  const { refetch } = invoices;

  useEffect(() => {
    if (!waiting) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts > POLL_ATTEMPTS) window.clearInterval(timer);
      else void refetch();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [waiting, refetch]);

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

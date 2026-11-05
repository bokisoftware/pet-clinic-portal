import './InvoiceDetailPage.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useParams } from 'react-router';
import { PdfButton } from '../../../../components/PdfButton';
import { formatCalendarDate, formatDate, formatDateTime, formatCents } from '../../../../lib/format';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { ObjectHeader } from '../../../../components/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ObjectHeader/ObjectHeader.types';
import { StatusDot } from '../../../../components/StatusDot';
import { toUuid } from '../../../../lib/ids';
import { invoiceLabel, invoiceTone } from '../../lib/invoices';
import { InvoiceLines } from './InvoiceLines';
import { PayDialog } from './PayDialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getInvoiceOptions, payInvoiceMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { getInvoicePdf } from '../../../../api/generated';
import { ownerPath } from '../../../../app/paths';

export function InvoiceDetailPage() {
  const { clinicSlug = '', invoiceId: invoiceParam = '' } = useParams();
  const invoiceId = toUuid(invoiceParam);
  const invoice = useQuery(getInvoiceOptions({ path: { id: invoiceId } }));
  const pay = useMutation(payInvoiceMutation());
  const [paying, setPaying] = useState(false);

  function closePay() {
    setPaying(false);
    pay.reset();
  }

  function onPay() {
    pay.mutate({ path: { id: invoiceId }, body: { method: 'card' } }, { onSuccess: closePay });
  }

  const facts: ObjectFact[] = invoice.data
    ? [
        { label: 'Pet', value: invoice.data.petName },
        { label: 'Visit', value: formatCalendarDate(invoice.data.serviceDate) },
        ...(invoice.data.issuedAt ? [{ label: 'Issued', value: formatDate(invoice.data.issuedAt) }] : []),
        ...(invoice.data.payment
          ? [
              {
                label: 'Paid',
                value: `${formatDateTime(invoice.data.payment.paidAt)} · ${invoice.data.payment.method}`,
              },
            ]
          : []),
        { label: 'Total', value: formatCents(invoice.data.totalCents, invoice.data.currency) },
      ]
    : [];

  return (
    <Box component="section" className="invoice-detail-page" data-testid="invoice-detail-page">
      {invoice.isPending && <LoadingState label="Loading invoice" />}
      {invoice.isError && (
        <ErrorState message="This invoice could not be loaded." onRetry={() => void invoice.refetch()} />
      )}
      {invoice.isSuccess && (
        <>
          <ObjectHeader
            back={{
              to: ownerPath.invoices(clinicSlug),
              label: 'Invoices',
              testId: 'back-to-invoices-link',
            }}
            title={invoice.data.number}
            badges={
              <StatusDot
                label={invoiceLabel(invoice.data.status)}
                tone={invoiceTone(invoice.data.status)}
                testId="invoice-status"
              />
            }
            facts={facts}
            actions={
              <>
                <PdfButton
                  label="PDF"
                  title={`Invoice ${invoice.data.number}`}
                  filename={`invoice-${invoice.data.number}.pdf`}
                  load={async () => (await getInvoicePdf({ path: { invoice_id: invoiceId } })).data}
                  testId="invoice-pdf-button"
                />
                {invoice.data.status === 'issued' && (
                  <Button
                    variant="contained"
                    onClick={() => setPaying(true)}
                    data-testid="pay-invoice-button"
                  >
                    Simulate payment
                  </Button>
                )}
              </>
            }
          />
          <InvoiceLines invoice={invoice.data} />
          <PayDialog
            open={paying}
            amount={formatCents(invoice.data.totalCents, invoice.data.currency)}
            busy={pay.isPending}
            error={pay.error}
            onPay={onPay}
            onClose={closePay}
          />
        </>
      )}
    </Box>
  );
}

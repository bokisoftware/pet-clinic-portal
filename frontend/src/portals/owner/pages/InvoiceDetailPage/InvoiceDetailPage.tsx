import './InvoiceDetailPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useParams } from 'react-router';
import { PdfButton } from '../../../../components/files/PdfButton';
import { formatCalendarDate, formatDate, formatDateTime, formatCents } from '../../../../lib/format';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { toUuid } from '../../../../lib/ids';
import { invoiceLabel, invoiceTone } from '../../../../lib/invoices';
import { InvoiceLines } from './InvoiceLines';
import { PayDialog } from './PayDialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getInvoiceOptions,
  getInvoicePdfOptions,
  payInvoiceMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';

import { DotList } from '../../../../components/ui/DotList/DotList';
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
                value: (
                  <DotList
                    items={[formatDateTime(invoice.data.payment.paidAt), invoice.data.payment.method]}
                  />
                ),
              },
            ]
          : []),
        { label: 'Total', value: formatCents(invoice.data.totalCents, invoice.data.currency) },
      ]
    : [];

  return (
    <Box component="section" className="invoice-detail-page" data-testid="invoice-detail-page">
      <QueryView query={invoice} loading="Loading invoice" error="This invoice could not be loaded.">
        {(loadedInvoice) => (
          <>
            <ObjectHeader
              back={{
                to: ownerPath.invoices(clinicSlug),
                label: 'Invoices',
                testId: 'back-to-invoices-link',
              }}
              title={loadedInvoice.number}
              badges={
                <StatusDot
                  label={invoiceLabel(loadedInvoice.status, 'owner')}
                  tone={invoiceTone(loadedInvoice.status)}
                  testId="invoice-status"
                />
              }
              facts={facts}
              actions={
                <>
                  <PdfButton
                    label="PDF"
                    title={`Invoice ${loadedInvoice.number}`}
                    filename={`invoice-${loadedInvoice.number}.pdf`}
                    pdf={getInvoicePdfOptions({ path: { invoice_id: invoiceId } })}
                    testId="invoice-pdf-button"
                  />
                  {loadedInvoice.status === 'issued' && (
                    <Button
                      variant="contained"
                      onClick={() => setPaying(true)}
                      data-testid="pay-invoice-button"
                    >
                      Pay
                    </Button>
                  )}
                </>
              }
            />
            <InvoiceLines invoice={loadedInvoice} />
            <PayDialog
              open={paying}
              invoiceNumber={loadedInvoice.number}
              amount={formatCents(loadedInvoice.totalCents, loadedInvoice.currency)}
              busy={pay.isPending}
              error={pay.error}
              onPay={onPay}
              onClose={closePay}
            />
          </>
        )}
      </QueryView>
    </Box>
  );
}

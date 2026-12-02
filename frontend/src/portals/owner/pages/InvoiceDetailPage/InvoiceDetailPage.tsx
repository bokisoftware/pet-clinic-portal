import './InvoiceDetailPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink, useParams } from 'react-router';
import { PdfButton } from '../../../../components/files/PdfButton';
import { formatCalendarDate, formatDateTime, formatCents } from '../../../../utils/format';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { toUuid } from '../../../../utils/ids';
import { invoiceLabel, invoiceTone } from '../../../../utils/invoices';
import { InvoiceLines } from './InvoiceLines';
import { useQuery } from '@tanstack/react-query';
import { getInvoiceOptions, getInvoicePdfOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';

import { DotList } from '../../../../components/ui/DotList/DotList';
export function InvoiceDetailPage() {
  const { clinicSlug = '', invoiceId: invoiceParam = '' } = useParams();
  const invoiceId = toUuid(invoiceParam);
  const invoice = useQuery(getInvoiceOptions({ path: { id: invoiceId } }));
  const facts: ObjectFact[] = invoice.data
    ? [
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
              summary={`${loadedInvoice.petName} · visit ${formatCalendarDate(loadedInvoice.serviceDate)}`}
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
                      component={RouterLink}
                      to={ownerPath.payInvoice(clinicSlug, invoiceId)}
                      data-testid="pay-invoice-button"
                    >
                      Pay {formatCents(loadedInvoice.totalCents, loadedInvoice.currency)}
                    </Button>
                  )}
                </>
              }
            />
            <InvoiceLines invoice={loadedInvoice} />
          </>
        )}
      </QueryView>
    </Box>
  );
}

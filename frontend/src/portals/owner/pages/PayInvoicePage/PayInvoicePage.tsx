import './PayInvoicePage.css';
import Box from '@mui/material/Box';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useParams } from 'react-router';
import { getInvoiceOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { formatCents } from '../../../../lib/format';
import { toUuid } from '../../../../lib/ids';
import { CardForm } from './CardForm';
import { PaymentDone } from './PaymentDone';
import { PaymentSummary } from './PaymentSummary';
import { usePayment } from './PayInvoicePage.hooks';

export function PayInvoicePage() {
  const { clinicSlug = '', invoiceId: param = '' } = useParams();
  const invoiceId = toUuid(param);
  const invoice = useQuery(getInvoiceOptions({ path: { id: invoiceId } }));
  const payment = usePayment(invoiceId);
  const back = ownerPath.invoice(clinicSlug, invoiceId);

  return (
    <Box component="section" className="pay-invoice-page" data-testid="pay-invoice-page">
      <QueryView query={invoice} loading="Loading invoice" error="This invoice could not be loaded.">
        {(loaded) => {
          const amount = formatCents(loaded.totalCents, loaded.currency);
          if (payment.receipt)
            return <PaymentDone invoice={loaded} amount={amount} receipt={payment.receipt} back={back} />;
          if (loaded.status !== 'issued' && !payment.processing) return <Navigate to={back} replace />;
          return (
            <>
              <PageHeader
                title="Pay invoice"
                back={{ to: back, label: `Invoice ${loaded.number}`, testId: 'back-to-invoice-link' }}
              />
              <div className="checkout">
                <CardForm
                  amount={amount}
                  busy={payment.processing}
                  error={payment.error}
                  onPay={(card) => void payment.submit(card.number)}
                />
                <PaymentSummary invoice={loaded} />
              </div>
            </>
          );
        }}
      </QueryView>
    </Box>
  );
}

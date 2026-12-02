import './PayInvoicePage.css';
import { MIN_PROCESSING_MS } from './PayInvoicePage.constants';
import Box from '@mui/material/Box';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useParams } from 'react-router';
import { getInvoiceOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { formatCents } from '../../../../utils/format';
import { toUuid } from '../../../../utils/ids';
import { CardForm } from './CardForm';
import { PaymentDone } from './PaymentDone';
import { PaymentSummary } from './PaymentSummary';
import valid from 'card-validator';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { payInvoiceMutation } from '../../../../api/generated/@tanstack/react-query.gen';

export function cardLabel(number: string): string {
  const digits = number.replace(/\D/g, '');
  const brand = valid.number(digits).card?.niceType ?? 'Card';
  return `${brand} ending ${digits.slice(-4)}`;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function usePayment(invoiceId: string) {
  const pay = useMutation(payInvoiceMutation());
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  async function submit(cardNumber: string): Promise<void> {
    setProcessing(true);
    pay.reset();
    const [paid] = await Promise.all([
      pay.mutateAsync({ path: { id: invoiceId }, body: { method: 'card' } }).catch(() => null),
      wait(MIN_PROCESSING_MS),
    ]);
    if (paid) setReceipt({ card: cardLabel(cardNumber), paidAt: paid.paidAt ?? new Date().toISOString() });
    setProcessing(false);
  }

  return { submit, processing, receipt, error: processing ? null : pay.error };
}

export type Receipt = { card: string; paidAt: string };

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

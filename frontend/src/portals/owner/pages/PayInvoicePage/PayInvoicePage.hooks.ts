import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { payInvoiceMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { MIN_PROCESSING_MS } from './PayInvoicePage.constants';
import { cardLabel, wait } from './PayInvoicePage.helpers';
import type { Receipt } from './PayInvoicePage.types';

export function usePayment(invoiceId: string) {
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

import type { InvoiceDetailResponse } from '../../../../../api/generated';
import type { Receipt } from '../PayInvoicePage.types';

export type Props = { invoice: InvoiceDetailResponse; amount: string; receipt: Receipt; back: string };

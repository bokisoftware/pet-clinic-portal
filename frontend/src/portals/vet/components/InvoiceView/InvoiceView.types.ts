import type { InvoiceDetailResponse } from '../../../../api/generated/billing';

export type Props = { invoice: InvoiceDetailResponse; showNumber?: boolean };

export type DateFact = { label: string; value: string };

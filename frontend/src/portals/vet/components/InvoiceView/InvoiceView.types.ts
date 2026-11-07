import type { InvoiceDetailResponse } from '../../../../api/generated';

export type Props = { invoice: InvoiceDetailResponse; showNumber?: boolean };

export type DateFact = { label: string; value: string };

export type NewLine = { code: string; quantity: number };

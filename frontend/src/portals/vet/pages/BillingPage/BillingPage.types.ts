import type { InvoiceStatus } from '../../../../api/generated/billing';
import type { Tone } from '../../../../lib/status.types';

export type StatusOption = { value: InvoiceStatus; label: string; tone: Tone };

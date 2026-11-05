import type { InvoiceStatus } from '../../../../api/generated';
import type { Tone } from '../../../../lib/status.types';

export type StatusOption = { value: InvoiceStatus; label: string; tone: Tone };

import type { Tone } from '../../../../../lib/status.types';
export type Props = { open: boolean; onClose: () => void };

export type StatusLook = { label: string; tone: Tone };

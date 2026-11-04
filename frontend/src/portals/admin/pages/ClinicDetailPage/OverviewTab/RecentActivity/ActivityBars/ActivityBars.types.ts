import type { Tone } from '../../../../../../../lib/status.types';

export type ActivityRow = { id: string; label: string; count: number; tone?: Tone };

export type Props = { title: string; rows: ActivityRow[]; total: number; testId: string };

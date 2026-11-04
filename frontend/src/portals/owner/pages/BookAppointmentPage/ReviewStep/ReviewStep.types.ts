import type { ReactNode } from 'react';

export type ReviewRow = { label: string; value: ReactNode; step: number };

export type Props = { rows: ReviewRow[]; onEdit: (step: number) => void };

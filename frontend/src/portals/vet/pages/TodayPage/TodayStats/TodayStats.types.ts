import type { ReactNode } from 'react';

export type Stat = { id: string; label: string; value: number | undefined; to: string; icon: ReactNode };

export type Props = { stats: Stat[] };

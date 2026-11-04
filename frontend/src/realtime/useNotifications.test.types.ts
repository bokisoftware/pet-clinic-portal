import type { ReactNode } from 'react';

export type WrapperProps = { children: ReactNode };

export type InvalidateSpy = { mock: { calls: unknown[][] } };

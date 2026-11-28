import type { ReactNode } from 'react';

export type Values = { password: string };

export type Props = {
  token: string;
  submitLabel: string;
  failed: string;
  errorTestId: string;
  submitTestId: string;
  afterError?: ReactNode;
};

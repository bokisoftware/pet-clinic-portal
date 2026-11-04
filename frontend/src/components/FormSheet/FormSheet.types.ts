import type { FormEventHandler, ReactNode } from 'react';

export type Props = {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitLabel: string;
  submitting: boolean;
  submitTestId: string;
  className: string;
  testId: string;
  maxWidth?: 'xs' | 'sm' | 'md';
  children: ReactNode;
};

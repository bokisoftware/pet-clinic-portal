import type { FormEventHandler, ReactElement, ReactNode } from 'react';
import type { TransitionProps } from '@mui/material/transitions';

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

export type SlideInProps = TransitionProps & { children: ReactElement };

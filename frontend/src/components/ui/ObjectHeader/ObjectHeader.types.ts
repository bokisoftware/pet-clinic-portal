import type { ReactNode } from 'react';

export type ObjectFact = {
  label: string;
  value: ReactNode;
  testId?: string | undefined;
  wide?: boolean | undefined;
  className?: string | undefined;
};

export type Props = {
  avatar?: ReactNode | undefined;
  title: ReactNode;
  badges?: ReactNode | undefined;
  facts?: ObjectFact[] | undefined;
  actions?: ReactNode | undefined;
  back?: { to: string; label: string; testId?: string | undefined } | undefined;
  tabs?: ReactNode | undefined;
  testId?: string | undefined;
};

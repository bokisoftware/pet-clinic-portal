import type { MouseEventHandler, ReactNode } from 'react';

export type Props = {
  titleId: string;
  title: ReactNode;
  onClose: MouseEventHandler<HTMLElement>;
};

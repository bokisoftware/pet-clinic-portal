import type { MouseEventHandler, ReactNode } from 'react';

export type Props = {
  titleId: string;
  title: ReactNode;
  foldable: boolean;
  small: boolean;
  onFold: () => void;
  onClose: MouseEventHandler<HTMLElement>;
};

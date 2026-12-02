import './DotList.css';
import clsx from 'clsx';
import type { ReactNode } from 'react';

export type Props = { items: ReactNode[]; className?: string; testId?: string };

export function DotList({ items, className, testId }: Props) {
  const shown = items.filter((item) => item !== null && item !== undefined && item !== false && item !== '');
  return (
    <span className={clsx('dot-list', className)} data-testid={testId}>
      <span className="dot-list-items">
        {shown.map((item, index) => (
          <span key={index} className="dot-list-item">
            {item}
          </span>
        ))}
      </span>
    </span>
  );
}

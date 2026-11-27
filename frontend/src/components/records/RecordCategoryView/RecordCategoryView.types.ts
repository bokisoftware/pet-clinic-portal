import type { ReactNode } from 'react';
import type { PetRecord } from '../../../api/generated';

export type Props = {
  records: PetRecord[];
  renderList: (records: PetRecord[]) => ReactNode;
  actions?: ReactNode | undefined;
  className?: string | undefined;
  plain?: boolean;
};

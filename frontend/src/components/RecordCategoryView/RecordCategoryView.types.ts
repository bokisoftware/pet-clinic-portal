import type { ReactNode } from 'react';
import type { PetRecord } from '../../api/generated/portal';

export type Props = {
  records: PetRecord[];
  renderList: (records: PetRecord[]) => ReactNode;
  actions?: ReactNode | undefined;
  className?: string | undefined;
};

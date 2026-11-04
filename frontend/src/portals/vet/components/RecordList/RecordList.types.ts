import type { PetRecord } from '../../../../api/generated/portal';

export type Props = {
  records: PetRecord[];
  groupByYear?: boolean;
  itemTestId?: string;
  testId?: string;
  className?: string;
};

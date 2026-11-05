import type { PetRecord } from '../../../../api/generated';

export type Props = {
  records: PetRecord[];
  groupByYear?: boolean;
  itemTestId?: string;
  testId?: string;
  className?: string;
};

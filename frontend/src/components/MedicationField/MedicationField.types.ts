import type { PetSpecies } from '../../api/generated/portal';

export type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  testId: string;
  species?: PetSpecies | undefined;
  error?: string | undefined;
};

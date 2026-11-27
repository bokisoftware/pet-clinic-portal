import type { Control } from 'react-hook-form';
import type { PetFormValues } from '../../../lib/petForm.types';

export type Props = {
  control: Control<PetFormValues>;
  nameOnly?: boolean;
  basics?: boolean;
};

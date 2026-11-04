import type { Control } from 'react-hook-form';
import type { PetSpecies } from '../../../api/generated/portal';
import type { RecordFormValues } from '../RecordFormDialog.types';

export type Props = { control: Control<RecordFormValues>; species?: PetSpecies | undefined };

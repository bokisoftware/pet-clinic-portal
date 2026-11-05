import type { Clinic } from '../../../../../../api/generated';
import type { ClinicFormValues } from '../../../../../../components/ClinicFormDialog/ClinicFormDialog.types';

export type HoursValues = Pick<ClinicFormValues, 'hours'>;

export type Props = { clinic: Clinic };

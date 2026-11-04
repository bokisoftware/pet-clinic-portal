import type { Patient } from '../../../../../api/generated/portal';

export type PatientRow = Patient;

export type Props = { clinicId: string };

export type PetStatusProps = { row: PatientRow };

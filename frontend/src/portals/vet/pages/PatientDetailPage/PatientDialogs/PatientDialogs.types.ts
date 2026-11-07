import type { Patient } from '../../../../../api/generated';
import type { PatientSheets } from '../PatientDetailPage.types';

export type Props = { patient: Patient; sheets: PatientSheets; onNotice: (notice: string) => void };

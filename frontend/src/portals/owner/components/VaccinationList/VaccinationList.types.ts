import type { Pet } from '../../../../api/generated/portal';
import type { VaccinationDue } from '../../lib/vaccinations.types';

export type Props = { vaccinations: VaccinationDue[]; pets?: Pet[]; bookable?: boolean };

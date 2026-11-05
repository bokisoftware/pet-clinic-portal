import type { Clinic } from '../../../../../../api/generated';
import type { HoursValues as WeekValues } from '../../../../../../lib/openingHours.types';

export type HoursValues = { hours: WeekValues };

export type Props = { clinic: Clinic };

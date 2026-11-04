import type { Me } from '../../api/generated/portal';
import type { DateOrder, HourCycle } from '../../lib/regional.types';

export type Props = {
  preferences: Me['preferences'];
  defaultTimeZone?: string | undefined;
};

export type Values = { timeZone: string; dateOrder: DateOrder | ''; hourCycle: HourCycle | '' };

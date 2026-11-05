import type { Me } from '../../api/generated';
import type { Values } from './RegionalSection.types';

export function toValues(preferences: Me['preferences']): Values {
  return {
    timeZone: preferences.timeZone ?? '',
    dateOrder: preferences.dateOrder ?? '',
    hourCycle: preferences.hourCycle ?? '',
  };
}

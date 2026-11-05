import type { Me, UpdateMeBody } from '../../../api/generated';
import type { Values } from './RegionalSection.types';

export function toValues(preferences: Me['preferences']): Values {
  return {
    timeZone: preferences.timeZone ?? '',
    dateOrder: preferences.dateOrder ?? '',
    hourCycle: preferences.hourCycle ?? '',
  };
}

export function toPreferencesBody(values: Values, withTimeZone: boolean): UpdateMeBody {
  return {
    preferences: {
      ...(withTimeZone ? { timeZone: values.timeZone || null } : {}),
      dateOrder: values.dateOrder || null,
      hourCycle: values.hourCycle || null,
    },
  };
}

export function regionalField(path: readonly PropertyKey[]): string | undefined {
  const [head, field] = path;
  return head === 'preferences' && typeof field === 'string' ? field : undefined;
}

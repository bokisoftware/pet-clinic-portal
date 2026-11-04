import type { Me } from '../api/generated/portal';

export type Regional = Me['preferences'];

export type DateOrder = NonNullable<Regional['dateOrder']>;

export type HourCycle = NonNullable<Regional['hourCycle']>;

export type DateOrderOption = { value: DateOrder; example: string };

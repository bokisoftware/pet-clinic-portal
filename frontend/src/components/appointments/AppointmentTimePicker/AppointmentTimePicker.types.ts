import type { Slot } from '../../../api/generated';

export type Props = {
  clinicSlug: string;
  vetUserId: string | undefined;
  date: string;
  durationMinutes: number;
  startsAt: string | undefined;
  timeZone: string | undefined;
  onDate: (date: string) => void;
  onDuration: (minutes: number) => void;
  onSlot: (startsAt: string, vetUserId: string) => void;
  anyOf?: readonly string[] | undefined;
  hideLength?: boolean;
};

export type VetSlot = Slot & { vetUserId: string };

export type FreeTimesInput = Pick<
  Props,
  'clinicSlug' | 'vetUserId' | 'anyOf' | 'date' | 'durationMinutes' | 'onDate'
>;

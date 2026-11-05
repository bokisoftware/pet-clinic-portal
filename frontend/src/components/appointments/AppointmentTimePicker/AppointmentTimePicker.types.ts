export type Props = {
  clinicSlug: string;
  vetUserId: string | undefined;
  date: string;
  durationMinutes: number;
  startsAt: string | undefined;
  timeZone: string | undefined;
  onDate: (date: string) => void;
  onDuration: (minutes: number) => void;
  onSlot: (startsAt: string) => void;
};

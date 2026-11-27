export type CalendarVisit = {
  id: string;
  petName: string;
  reason: string;
  vetName: string;
  startsAt: string;
  endsAt: string;
  confirmed: boolean;
  clinicName?: string | undefined;
  address?: string | undefined;
};

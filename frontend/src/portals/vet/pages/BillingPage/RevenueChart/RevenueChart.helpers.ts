export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short' }).format(new Date(`${month}-15T12:00:00Z`));
}

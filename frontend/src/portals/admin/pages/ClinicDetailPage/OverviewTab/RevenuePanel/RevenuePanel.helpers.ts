export function monthDate(month: string): Date {
  return new Date(`${month}-01T00:00:00Z`);
}

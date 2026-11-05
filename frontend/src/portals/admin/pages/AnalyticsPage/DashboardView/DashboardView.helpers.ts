export function newPatientsEmpty(buckets: number, total: number): string | null {
  if (buckets === 0) return 'No full month in this period.';
  if (total === 0) return 'No new patients in this period.';
  return null;
}

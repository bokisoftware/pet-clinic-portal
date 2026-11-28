export const SPECIALTIES = [
  'general',
  'surgery',
  'dentistry',
  'dermatology',
  'exotics',
  'cardiology',
  'internal medicine',
  'ophthalmology',
];

export function specialtyLabel(specialty: string): string {
  return specialty.charAt(0).toUpperCase() + specialty.slice(1);
}

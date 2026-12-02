import { useAuth } from '../../auth/useAuth';

export type ScopedClinic = { id: string; demoSandbox: boolean };

export function useDemoClinic(): string | null {
  const { user } = useAuth();
  return user?.role === 'admin' && user.demo ? user.clinicId : null;
}

export function shownClinic(demoClinic: string | null): (clinic: ScopedClinic) => boolean {
  return (clinic) => (demoClinic ? clinic.id === demoClinic : !clinic.demoSandbox);
}

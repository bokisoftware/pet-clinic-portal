import { useAuth } from '../auth/useAuth';

export function useUploadsAllowed(enabled = true): boolean {
  const { user } = useAuth();
  return enabled && user?.demo !== true;
}

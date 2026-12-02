import { useEffect, type RefObject } from 'react';
import { useBlocker } from 'react-router';

export function useLeaveGuard(dirty: boolean, leaving?: RefObject<boolean>) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && leaving?.current !== true && currentLocation.pathname !== nextLocation.pathname,
  );
}

import { useEffect, useEffectEvent, useId } from 'react';

const mounted = new Set<string>();

export function useBackGestureCloses(active: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose);
  const sheetId = useId();

  useEffect(() => {
    if (!active) return;
    const ours = () => {
      const state: unknown = window.history.state;
      return (
        typeof state === 'object' && state !== null && 'formSheet' in state && state.formSheet === sheetId
      );
    };
    mounted.add(sheetId);
    if (!ours()) window.history.pushState({ ...window.history.state, formSheet: sheetId }, '');
    const onPopState = () => close();
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      mounted.delete(sheetId);
      queueMicrotask(() => {
        if (!mounted.has(sheetId) && ours()) window.history.back();
      });
    };
  }, [active, sheetId]);
}

import { useEffect, useEffectEvent, useId } from 'react';

export function useBackGestureCloses(active: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose);
  const sheetId = useId();

  useEffect(() => {
    if (!active) return;
    const marker = { formSheet: sheetId };
    window.history.pushState({ ...window.history.state, ...marker }, '');
    const onPopState = () => close();
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      const state: unknown = window.history.state;
      const stillOurs =
        typeof state === 'object' &&
        state !== null &&
        'formSheet' in state &&
        state.formSheet === marker.formSheet;
      if (stillOurs) window.history.back();
    };
  }, [active, sheetId]);
}

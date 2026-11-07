import { useId, useMemo, useState } from 'react';
import type { Sheet, SheetFor, SheetState } from './useSheet.types';

export function useSheet(): Sheet {
  const id = useId();
  const [state, setState] = useState({ open: false, opened: 0 });
  const actions = useMemo(
    () => ({
      show: () => setState((current) => ({ open: true, opened: current.opened + 1 })),
      hide: () => setState((current) => ({ ...current, open: false })),
    }),
    [],
  );
  return { open: state.open, key: `${id}-${state.opened}`, ...actions };
}

export function useSheetFor<T>(): SheetFor<T> {
  const id = useId();
  const [state, setState] = useState<SheetState<T>>({ open: false, value: null, opened: 0 });
  const actions = useMemo(
    () => ({
      show: (value: T) => setState((current) => ({ open: true, value, opened: current.opened + 1 })),
      hide: () => setState((current) => ({ ...current, open: false })),
    }),
    [],
  );
  return { open: state.open, value: state.value, key: `${id}-${state.opened}`, ...actions };
}

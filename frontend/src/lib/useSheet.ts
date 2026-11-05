import { useMemo, useState } from 'react';
import type { Sheet, SheetFor, SheetState } from './useSheet.types';

export function useSheet(): Sheet {
  const [state, setState] = useState({ open: false, key: 0 });
  const actions = useMemo(
    () => ({
      show: () => setState((current) => ({ open: true, key: current.key + 1 })),
      hide: () => setState((current) => ({ ...current, open: false })),
    }),
    [],
  );
  return { ...state, ...actions };
}

export function useSheetFor<T>(): SheetFor<T> {
  const [state, setState] = useState<SheetState<T>>({ value: null, key: 0 });
  const actions = useMemo(
    () => ({
      show: (value: T) => setState((current) => ({ value, key: current.key + 1 })),
      hide: () => setState((current) => ({ ...current, value: null })),
    }),
    [],
  );
  return { open: state.value !== null, value: state.value, key: state.key, ...actions };
}

import { useMemo, useState } from 'react';
import type { Sheet } from './useSheet.types';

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

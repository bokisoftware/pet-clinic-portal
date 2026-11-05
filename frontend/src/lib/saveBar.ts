import { createContext, useContext, useEffect } from 'react';
import type { SaveBarSection, SaveBarApi } from './saveBar.types';

export const SaveBarContext = createContext<SaveBarApi | null>(null);

export function useSaveBarSection(id: string, section: SaveBarSection): void {
  const api = useContext(SaveBarContext);

  useEffect(() => {
    api?.report(id, section);
  }, [api, id, section]);

  useEffect(() => () => api?.report(id, null), [api, id]);
}

export function dirtyIdsOf(sections: ReadonlyMap<string, SaveBarSection>): string[] {
  return [...sections]
    .filter(([, section]) => section.dirty)
    .map(([id]) => id)
    .sort();
}

export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

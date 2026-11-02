import { createContext, useContext, useEffect, useRef } from 'react';

export type SaveBarSection = {
  dirty: boolean;
  save: () => Promise<boolean>;
  discard: () => void;
};

export type SaveBarApi = { report: (id: string, section: SaveBarSection | null) => void };

export const SaveBarContext = createContext<SaveBarApi | null>(null);

export function useSaveBarSection(id: string, section: SaveBarSection): void {
  const api = useContext(SaveBarContext);
  const latest = useRef(section);
  latest.current = section;

  useEffect(() => {
    api?.report(id, {
      dirty: section.dirty,
      save: () => latest.current.save(),
      discard: () => latest.current.discard(),
    });
  }, [api, id, section.dirty]);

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

import { createContext, useContext, useEffect } from 'react';

type PopperState = {
  rects: { reference: { y: number; height: number } };
  elements: { popper: HTMLElement };
};

export type PopperStep = { state: PopperState };

const SAVE_BAR_CLEARANCE = 88;

const TOP_CLEARANCE = 72;

const LIST_MARGIN = 16;

export const saveBarPopperProps = {
  modifiers: [
    { name: 'offset', options: { offset: [0, 6] } },
    { name: 'flip', options: { padding: { top: TOP_CLEARANCE, bottom: SAVE_BAR_CLEARANCE } } },
    { name: 'preventOverflow', options: { padding: { top: TOP_CLEARANCE, bottom: SAVE_BAR_CLEARANCE } } },
    {
      name: 'fitAboveSaveBar',
      enabled: true,
      phase: 'beforeMain' as const,
      fn: ({ state }: PopperStep) => {
        const reference = state.rects.reference;
        const fieldTop = reference.y - window.scrollY;
        const below = window.innerHeight - SAVE_BAR_CLEARANCE - (fieldTop + reference.height) - LIST_MARGIN;
        const above = fieldTop - TOP_CLEARANCE - LIST_MARGIN;
        const room = Math.max(120, Math.max(below, above));
        state.elements.popper.style.setProperty('--popper-room', `${Math.round(room)}px`);
      },
    },
  ],
};

export type SaveBarSection = {
  dirty: boolean;
  save: () => Promise<boolean>;
  discard: () => void;
};

export type SaveBarApi = { report: (id: string, section: SaveBarSection | null) => void };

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

export function sameIds(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((id, index) => id === second[index]);
}

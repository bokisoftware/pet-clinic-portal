import type { PopperStep } from './saveBarPopper.types';

export const SAVE_BAR_CLEARANCE = 88;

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

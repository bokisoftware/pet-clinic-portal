import type { Box, Band } from './Tour.types';
import { SPOTLIGHT_PAD } from './Tour.constants';

export function dimBands(box: Box | null): Band[] {
  const top = box ? Math.max(0, box.top - SPOTLIGHT_PAD) : 0;
  const left = box ? Math.max(0, box.left - SPOTLIGHT_PAD) : 0;
  const right = box ? box.left + box.width + SPOTLIGHT_PAD : 0;
  const bottom = box ? box.top + box.height + SPOTLIGHT_PAD : 0;
  return [
    {
      side: 'top',
      vars: { '--band-top': '0px', '--band-left': '0px', '--band-right': '0px', '--band-height': `${top}px` },
    },
    {
      side: 'bottom',
      vars: {
        '--band-top': `${bottom}px`,
        '--band-left': '0px',
        '--band-right': '0px',
        '--band-height': 'auto',
      },
    },
    {
      side: 'left',
      vars: {
        '--band-top': `${top}px`,
        '--band-left': '0px',
        '--band-width': `${left}px`,
        '--band-height': `${bottom - top}px`,
      },
    },
    {
      side: 'right',
      vars: {
        '--band-top': `${top}px`,
        '--band-left': `${right}px`,
        '--band-right': '0px',
        '--band-height': `${bottom - top}px`,
      },
    },
  ];
}

export function sameBox(one: Box | null, other: Box | null): boolean {
  if (one === null || other === null) return one === other;
  return (
    one.top === other.top &&
    one.left === other.left &&
    one.width === other.width &&
    one.height === other.height
  );
}

export function boxOf(element: Element | null): Box | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

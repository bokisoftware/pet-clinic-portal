import { ANIMALS, LAST_ANIMAL_KEY } from './LandingArt.constants';
import type { Shape } from './LandingArt.types';

export function shapeAt(index: number): Shape {
  const animal = ANIMALS[index % ANIMALS.length] ?? ANIMALS[0];
  if (!animal) return { name: 'none', width: 1, height: 1, path: '' };
  const [width, height, , , path] = animal.icon;
  return { name: animal.iconName, width, height, path: Array.isArray(path) ? path.join(' ') : path };
}

function lastIndex(): number {
  try {
    return Number(window.localStorage.getItem(LAST_ANIMAL_KEY) ?? -1);
  } catch {
    return -1;
  }
}

function remember(index: number): void {
  try {
    window.localStorage.setItem(LAST_ANIMAL_KEY, String(index));
  } catch {
    return;
  }
}

export function nextIndex(last: number, roll: number): number {
  const others = ANIMALS.map((_, index) => index).filter((index) => index !== last);
  return others[Math.floor(roll * others.length)] ?? 0;
}

export function randomShape(): Shape {
  const index = nextIndex(lastIndex(), Math.random());
  remember(index);
  return shapeAt(index);
}

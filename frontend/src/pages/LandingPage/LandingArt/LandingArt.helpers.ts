import { ANIMALS } from './LandingArt.constants';
import type { Shape } from './LandingArt.types';

export function shapeAt(index: number): Shape {
  const animal = ANIMALS[index % ANIMALS.length] ?? ANIMALS[0];
  if (!animal) return { name: 'none', width: 1, height: 1, path: '' };
  const [width, height, , , path] = animal.icon;
  return { name: animal.iconName, width, height, path: Array.isArray(path) ? path.join(' ') : path };
}

export function randomShape(): Shape {
  return shapeAt(Math.floor(Math.random() * ANIMALS.length));
}

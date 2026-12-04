import './LandingArt.css';
import { useState } from 'react';
import clsx from 'clsx';
import {
  faCat,
  faCow,
  faDog,
  faDove,
  faFish,
  faFrog,
  faHorse,
  faOtter,
} from '@fortawesome/free-solid-svg-icons';

export const ANIMALS = [faDog, faCat, faHorse, faDove, faFish, faCow, faOtter, faFrog];

const LAST_ANIMAL_KEY = 'landing-animal';

function shapeAt(index: number): Shape {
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

function randomShape(): Shape {
  const index = nextIndex(lastIndex(), Math.random());
  remember(index);
  return shapeAt(index);
}

export type Props = { className?: string };

type Shape = { name: string; width: number; height: number; path: string };

export function LandingArt({ className }: Props) {
  const [shape] = useState(randomShape);
  const scale = 280 / shape.width;
  return (
    <svg
      className={clsx('landing-art', className)}
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
      data-testid="landing-art"
      data-animal={shape.name}
    >
      <polygon className="band" points="500,900 4260,-2172 4380,-2172 620,900" />
      <polygon className="field" points="620,900 4380,-2172 6000,-2172 6000,900" />
      <polygon className="stripe" points="800,900 4560,-2172 4650,-2172 890,900" />
      <g className="spot">
        <g transform={`translate(1008, ${850 - shape.height * scale}) scale(${scale})`}>
          <path className="animal" d={shape.path} />
        </g>
      </g>
    </svg>
  );
}

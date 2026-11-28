import './LandingArt.css';
import { useState } from 'react';
import clsx from 'clsx';
import { randomShape } from './LandingArt.helpers';
import type { Props } from './LandingArt.types';

export function LandingArt({ className }: Props) {
  const [shape] = useState(randomShape);
  const scale = 300 / shape.width;
  return (
    <svg
      className={clsx('landing-art', className)}
      viewBox="0 0 640 520"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      data-testid="landing-art"
      data-animal={shape.name}
    >
      <circle className="disc" cx="320" cy="260" r="220" />
      <circle className="ring" cx="320" cy="260" r="250" />
      <circle className="bead" cx="536" cy="96" r="14" />
      <g transform={`translate(${320 - 150}, ${260 - (shape.height * scale) / 2}) scale(${scale})`}>
        <path className="animal" d={shape.path} />
      </g>
    </svg>
  );
}

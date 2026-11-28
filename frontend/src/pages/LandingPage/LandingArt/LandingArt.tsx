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
      <circle className="disc" cx="320" cy="250" r="190" />
      <g transform={`translate(170, ${250 - (shape.height * scale) / 2}) scale(${scale})`}>
        <path className="animal" d={shape.path} />
      </g>
    </svg>
  );
}

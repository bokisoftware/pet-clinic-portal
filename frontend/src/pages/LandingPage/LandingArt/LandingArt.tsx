import './LandingArt.css';
import { useState } from 'react';
import clsx from 'clsx';
import { randomShape } from './LandingArt.helpers';
import type { Props } from './LandingArt.types';

export function LandingArt({ className }: Props) {
  const [shape] = useState(randomShape);
  const scale = 190 / shape.width;
  return (
    <svg
      className={clsx('landing-art', className)}
      viewBox="0 0 640 560"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-testid="landing-art"
      data-animal={shape.name}
    >
      <rect className="ground" width="640" height="560" />
      <polygon className="band" points="150,560 640,-40 640,70 240,560" />
      <polygon className="field" points="240,560 640,70 640,560" />
      <polygon className="stripe" points="340,560 640,192 640,262 397,560" />
      <g transform={`translate(430, ${520 - shape.height * scale}) scale(${scale})`}>
        <path className="animal" d={shape.path} />
      </g>
    </svg>
  );
}

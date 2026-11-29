import './LandingArt.css';
import { useState } from 'react';
import clsx from 'clsx';
import { randomShape } from './LandingArt.helpers';
import type { Props } from './LandingArt.types';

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
      <rect className="ground" x="-2000" y="-2000" width="3440" height="2900" />
      <polygon className="band" points="500,900 1440,132 1440,230 620,900" />
      <polygon className="field" points="620,900 1440,230 1440,900" />
      <polygon className="stripe" points="800,900 1440,377 1440,450 890,900" />
      <g transform={`translate(1110, ${850 - shape.height * scale}) scale(${scale})`}>
        <path className="animal" d={shape.path} />
      </g>
    </svg>
  );
}

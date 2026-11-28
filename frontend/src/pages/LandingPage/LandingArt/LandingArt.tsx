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
      <circle className="arc" cx="320" cy="250" r="226" pathLength="100" />
      <path className="mark" d="M548 96v28M534 110h28" />
      <path className="mark" d="M84 318v20M74 328h20" />
      <g transform={`translate(170, ${400 - shape.height * scale}) scale(${scale})`}>
        <path className="animal" d={shape.path} />
      </g>
      <path className="ground" d="M40 400h560" />
      <path className="ground soft" d="M150 420h340" />
      <path className="ground faint" d="M230 440h180" />
    </svg>
  );
}

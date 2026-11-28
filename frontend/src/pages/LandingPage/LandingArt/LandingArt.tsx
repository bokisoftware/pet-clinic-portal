import './LandingArt.css';
import clsx from 'clsx';
import { DOTS, LINES } from './LandingArt.constants';
import type { Props } from './LandingArt.types';

export function LandingArt({ className }: Props) {
  return (
    <svg
      className={clsx('landing-art', className)}
      viewBox="0 0 640 640"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-testid="landing-art"
    >
      {LINES.map((at) => (
        <g key={at} className="grid">
          <line x1={at} y1="0" x2={at} y2="640" />
          <line x1="0" y1={at} x2="640" y2={at} />
        </g>
      ))}
      <rect className="tile" x="80" y="80" width="160" height="160" />
      <rect className="tile soft" x="400" y="80" width="80" height="80" />
      <rect className="tile" x="400" y="400" width="160" height="160" />
      <rect className="tile accent" x="240" y="240" width="160" height="160" />
      <path className="cross" d="M304 280h32v24h24v32h-24v24h-32v-24h-24v-32h24z" />
      <circle className="ring" cx="320" cy="320" r="160" />
      <circle className="ring" cx="320" cy="320" r="240" />
      <circle className="ring strong" cx="480" cy="160" r="40" />
      <line className="axis" x1="80" y1="480" x2="560" y2="480" />
      <polyline
        className="pulse"
        points="80,480 176,480 200,440 224,520 252,400 280,480 400,480 420,456 440,480 560,480"
      />
      {DOTS.map((index) => (
        <circle key={index} className="dot" cx={96 + index * 16} cy="560" r="2.5" />
      ))}
      {DOTS.map((index) => (
        <circle key={index} className="dot" cx={96 + index * 16} cy="576" r="2.5" />
      ))}
    </svg>
  );
}

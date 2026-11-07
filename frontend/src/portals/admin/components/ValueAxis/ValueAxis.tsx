import './ValueAxis.css';
import { MARGIN } from '../../../../lib/chartScale';
import type { Props } from './ValueAxis.types';

export function ValueAxis({ values, width, y, format }: Props) {
  return (
    <g className="value-axis">
      {values.map((value) => (
        <g key={value}>
          <line className="grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(value)} y2={y(value)} />
          <text className="tick" x={MARGIN.left - 6} y={y(value)} dy="0.32em" textAnchor="end">
            {format(value)}
          </text>
        </g>
      ))}
    </g>
  );
}

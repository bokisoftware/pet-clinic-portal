import type { BarBox } from './BarChart.types';

export function topRounded({ x, y, width, height }: BarBox, radius: number): string {
  const corner = Math.max(0, Math.min(radius, width / 2, height));
  return `M${x},${y + height}V${y + corner}Q${x},${y} ${x + corner},${y}H${x + width - corner}Q${x + width},${y} ${x + width},${y + corner}V${y + height}Z`;
}

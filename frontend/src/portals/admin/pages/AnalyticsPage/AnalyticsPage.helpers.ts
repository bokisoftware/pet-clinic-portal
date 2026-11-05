export function figureElement(figure: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `.kpi-tile[data-figure="${figure}"], .chart-card[data-figure="${figure}"]`,
  );
}

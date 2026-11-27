export function figureValue(value: string): string {
  return value.split(' (')[0] ?? value;
}

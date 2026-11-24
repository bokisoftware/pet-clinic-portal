const NUMBER_WITH_UNIT = /(\d[\d,.]*) (minutes?|hours?|days?|weeks?|months?|years?|visits?|appointments?|%)/g;

export function keepUnitsTogether(text: string): string {
  return text.replace(NUMBER_WITH_UNIT, '$1 $2');
}

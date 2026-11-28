import valid from 'card-validator';

export function cardLabel(number: string): string {
  const digits = number.replace(/\D/g, '');
  const brand = valid.number(digits).card?.niceType ?? 'Card';
  return `${brand} ending ${digits.slice(-4)}`;
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

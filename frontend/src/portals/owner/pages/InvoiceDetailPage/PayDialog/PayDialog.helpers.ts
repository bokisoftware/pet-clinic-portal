import valid from 'card-validator';

export function formatCardNumber(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, 19);
  const gaps = valid.number(digits).card?.gaps ?? [4, 8, 12];
  let out = '';
  for (const [index, digit] of [...digits].entries()) out += gaps.includes(index) ? ` ${digit}` : digit;
  return out;
}

export function formatExpiry(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function cardBrand(number: string): string | null {
  return valid.number(number).card?.niceType ?? null;
}

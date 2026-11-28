import type {
  PriceListResponse,
  PriceListItemDto,
  ReplacePriceListRequest,
} from '../../../../../api/generated';
import type { Values } from './PricesSection.types';

export function toRows(list: PriceListResponse): Values {
  return {
    currency: list.currency,
    items: list.items.map((item) => ({
      code: item.code,
      name: item.name,
      price: (item.unitPriceCents / 100).toFixed(2),
    })),
  };
}

export function codeFrom(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function toItems(values: Values): PriceListItemDto[] {
  return values.items.map((row) => ({
    code: row.code.trim().toUpperCase() || codeFrom(row.name),
    name: row.name.trim(),
    unitPriceCents: row.price.trim() === '' ? Number.NaN : Math.round(Number(row.price) * 100),
  }));
}

export function toPriceListBody(values: Values): ReplacePriceListRequest {
  return { items: toItems(values), currency: values.currency };
}

const FIELD_OF: Record<string, string> = { unitPriceCents: 'price', code: 'name' };

export function priceField(path: readonly PropertyKey[]): string | undefined {
  const [head, index, key] = path;
  if (head !== 'items' || typeof index !== 'number') return undefined;
  return `items.${String(index)}.${FIELD_OF[String(key)] ?? String(key)}`;
}

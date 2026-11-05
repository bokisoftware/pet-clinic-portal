import type { PriceListResponse, PriceListItemDto } from '../../../../../api/generated';
import type { Values } from './PricesSection.types';

export function toRows(list: PriceListResponse): Values {
  return {
    items: list.items.map((item) => ({
      code: item.code,
      name: item.name,
      price: (Number(item.unitPriceCents) / 100).toFixed(2),
    })),
  };
}

export function toItems(values: Values): PriceListItemDto[] {
  return values.items.map((row) => ({
    code: row.code.trim().toUpperCase(),
    name: row.name.trim(),
    unitPriceCents: Math.round(Number(row.price) * 100),
  }));
}

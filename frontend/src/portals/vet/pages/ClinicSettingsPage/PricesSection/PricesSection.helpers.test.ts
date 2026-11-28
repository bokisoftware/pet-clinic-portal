import { describe, expect, it } from 'vitest';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { PRICES_FORM } from './PricesSection.constants';
import { priceField, toPriceListBody } from './PricesSection.helpers';
import type { Values } from './PricesSection.types';

const resolve = bodyResolver<Values>(PRICES_FORM, toPriceListBody, priceField);

async function errorsOf(values: Values) {
  const result = await resolve(values, undefined, { fields: {}, shouldUseNativeValidation: false });
  return JSON.parse(JSON.stringify(result.errors)) as unknown;
}

describe('price list form', () => {
  it('asks for a missing price on its row', async () => {
    expect(
      await errorsOf({ currency: 'EUR', items: [{ code: 'exam', name: 'Exam', price: '' }] }),
    ).toMatchObject({
      items: [{ price: { message: 'Required' } }],
    });
  });

  it('marks a malformed code and a repeated code on the item name of the row that has it', async () => {
    expect(
      await errorsOf({
        currency: 'EUR',
        items: [
          { code: 'exam', name: 'Exam', price: '20' },
          { code: 'EXAM', name: 'Second exam', price: '10' },
          { code: 'bad code', name: 'Bad', price: '5' },
        ],
      }),
    ).toMatchObject({
      items: [
        null,
        { name: { message: 'This item is already on the list' } },
        { name: { message: 'Not in the expected format' } },
      ],
    });
  });

  it('passes a valid list and sends codes in capitals with prices in cents', async () => {
    expect(
      await errorsOf({ currency: 'EUR', items: [{ code: 'vax_1', name: 'Vaccine', price: '12.50' }] }),
    ).toEqual({});
    expect(
      toPriceListBody({ currency: 'EUR', items: [{ code: ' vax_1 ', name: ' Vaccine ', price: '12.50' }] }),
    ).toEqual({
      items: [{ code: 'VAX_1', name: 'Vaccine', unitPriceCents: 1250 }],
      currency: 'EUR',
    });
  });
});

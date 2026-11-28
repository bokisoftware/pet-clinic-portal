import { zReplacePriceListRequest } from '../../../../../api/generated/zod.gen';
import '../../../../../lib/zodMessages';

export const PRICES_FORM = zReplacePriceListRequest.superRefine((body, ctx) => {
  const codes = (body.items ?? []).map((item) => item.code);
  codes.forEach((code, index) => {
    if (code && codes.indexOf(code) !== index)
      ctx.addIssue({
        code: 'custom',
        path: ['items', index, 'code'],
        message: 'This item is already on the list',
      });
  });
});

export const CURRENCIES = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'RSD',
  'PLN',
  'CZK',
  'HUF',
  'RON',
  'BGN',
  'SEK',
  'NOK',
  'DKK',
  'CAD',
  'AUD',
] as const;

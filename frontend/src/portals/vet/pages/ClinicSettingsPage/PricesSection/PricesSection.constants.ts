import { zReplacePriceListRequest } from '../../../../../api/generated/zod.gen';
import '../../../../../lib/zodMessages';

export const PRICES_FORM = zReplacePriceListRequest.superRefine((body, ctx) => {
  const codes = (body.items ?? []).map((item) => item.code);
  codes.forEach((code, index) => {
    if (code && codes.indexOf(code) !== index)
      ctx.addIssue({ code: 'custom', path: ['items', index, 'code'], message: 'Codes must be unique' });
  });
});

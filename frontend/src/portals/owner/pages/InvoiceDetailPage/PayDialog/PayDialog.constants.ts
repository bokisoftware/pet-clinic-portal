import valid from 'card-validator';
import * as z from 'zod';
import type { CardValues } from './PayDialog.types';

export const EMPTY_CARD: CardValues = { name: '', number: '', expiry: '', cvc: '' };

export const CARD_FORM = z
  .object({
    name: z.string().trim().min(1),
    number: z.string().refine((value) => valid.number(value).isValid, 'Check the card number'),
    expiry: z.string().refine((value) => valid.expirationDate(value).isValid, 'Use MM/YY, in the future'),
    cvc: z.string(),
  })
  .refine((card) => valid.cvv(card.cvc, valid.number(card.number).card?.code.size ?? 3).isValid, {
    path: ['cvc'],
    message: 'Check the security code',
  });

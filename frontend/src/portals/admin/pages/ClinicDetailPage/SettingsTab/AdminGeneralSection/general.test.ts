import { describe, expect, it } from 'vitest';
import { isGeneralField, toGeneralInput } from './general';

describe('clinic general settings', () => {
  it('trims values and lowercases the portal name', () => {
    expect(
      toGeneralInput({
        name: ' North ',
        slug: ' North-Paws ',
        address: ' 1 Road ',
        timezone: ' Europe/Berlin ',
      }),
    ).toEqual({ name: 'North', slug: 'north-paws', address: '1 Road', timezone: 'Europe/Berlin' });
  });

  it('knows which API error paths belong to its fields', () => {
    expect(isGeneralField('slug')).toBe(true);
    expect(isGeneralField('openingHours.mon')).toBe(false);
  });
});

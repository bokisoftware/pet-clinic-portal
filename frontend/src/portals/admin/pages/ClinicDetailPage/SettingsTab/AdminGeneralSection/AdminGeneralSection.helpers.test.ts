import { describe, expect, it } from 'vitest';
import { toGeneralInput } from './AdminGeneralSection.helpers';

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
});

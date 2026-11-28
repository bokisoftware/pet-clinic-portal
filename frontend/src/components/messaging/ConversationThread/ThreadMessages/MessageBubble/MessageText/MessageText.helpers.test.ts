import { describe, expect, it } from 'vitest';
import { partsOf } from './MessageText.helpers';

describe('partsOf', () => {
  it('splits text around web addresses and leaves closing punctuation outside the link', () => {
    expect(partsOf('See https://example.org/a?b=1, then call.')).toEqual([
      { text: 'See ' },
      { text: 'https://example.org/a?b=1', href: 'https://example.org/a?b=1' },
      { text: ', then call.' },
    ]);
  });

  it('keeps plain text and other schemes as text', () => {
    expect(partsOf('No links here')).toEqual([{ text: 'No links here' }]);
    expect(partsOf('javascript:alert(1)')).toEqual([{ text: 'javascript:alert(1)' }]);
  });
});

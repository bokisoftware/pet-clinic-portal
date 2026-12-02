import { describe, expect, it } from 'vitest';
import { keepHyphenated } from './text';

describe('keepHyphenated', () => {
  it('joins hyphenated words with a non-breaking hyphen', () => {
    expect(keepHyphenated('Fleas: year-round prevention')).toBe('Fleas: year‑round prevention');
  });

  it('leaves dashes between numbers and spaced dashes alone', () => {
    expect(keepHyphenated('2026-11-03 - notes')).toBe('2026-11-03 - notes');
  });
});

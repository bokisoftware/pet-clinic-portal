import { describe, expect, it } from 'vitest';
import { toPlainText } from './plain-text.js';

describe('toPlainText', () => {
  it('strips Markdown emphasis, headings, bullets and numbering the model adds anyway', () => {
    expect(toPlainText('## Weight\n**Weight:** 4.2 kg\n- Rabies due\n1. DHPP due\n`code`')).toBe(
      'Weight\nWeight: 4.2 kg\nRabies due\nDHPP due\ncode',
    );
  });

  it('keeps hyphens and numbers inside sentences and collapses blank runs', () => {
    expect(toPlainText('A well-fed dog weighs 32.5 kg.\n\n\n\nRe-check in 2 weeks.')).toBe(
      'A well-fed dog weighs 32.5 kg.\n\nRe-check in 2 weeks.',
    );
  });
});

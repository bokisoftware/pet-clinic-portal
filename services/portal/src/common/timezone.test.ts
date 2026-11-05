import { describe, expect, it } from 'vitest';
import { canonicalTimeZone } from './timezone.js';

describe('canonicalTimeZone', () => {
  it('returns the IANA spelling for any accepted case', () => {
    expect(canonicalTimeZone('europe/belgrade')).toBe('Europe/Belgrade');
    expect(canonicalTimeZone('America/New_York')).toBe('America/New_York');
    expect(canonicalTimeZone('UTC')).toBe('UTC');
  });

  it('rejects offsets, abbreviations and unknown zones', () => {
    expect(canonicalTimeZone('+01:00')).toBeNull();
    expect(canonicalTimeZone('Mars/Base')).toBeNull();
    expect(canonicalTimeZone('')).toBeNull();
  });
});

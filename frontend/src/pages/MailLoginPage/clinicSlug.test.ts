import { describe, expect, it } from 'vitest';
import { clinicSlugFrom } from './clinicSlug';

describe('clinicSlugFrom', () => {
  it('reads a slug, a clinic name or a portal link', () => {
    expect(clinicSlugFrom(' north-paws ')).toBe('north-paws');
    expect(clinicSlugFrom('North Paws')).toBe('north-paws');
    expect(clinicSlugFrom('Elm Street Vets!')).toBe('elm-street-vets');
    expect(clinicSlugFrom('http://localhost:5175/portal/demo-12/appointments/new')).toBe('demo-12');
    expect(clinicSlugFrom('/portal/south-tails')).toBe('south-tails');
    expect(clinicSlugFrom('https://pets.example/portal/North%20Paws?x=1')).toBe('north-paws');
    expect(clinicSlugFrom('/portal/bad%zz')).toBe('bad-zz');
  });

  it('gives nothing for blank input and caps the length', () => {
    expect(clinicSlugFrom('   ')).toBe('');
    expect(clinicSlugFrom('---')).toBe('');
    expect(clinicSlugFrom('a'.repeat(100))).toHaveLength(60);
  });
});

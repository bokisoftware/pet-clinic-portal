import { describe, expect, it } from 'vitest';
import type { NewPet } from '../../schema/pets.js';
import { petsWithPhoto } from './photos.js';

function pet(clinicId: string, index: number): NewPet {
  return {
    id: `${clinicId}-${String(index)}`,
    clinicId,
    ownerId: 'owner',
    name: `Pet ${String(index)}`,
    species: 'dog',
    sex: 'unknown',
  };
}

describe('petsWithPhoto', () => {
  const pets = [
    ...Array.from({ length: 13 }, (_, index) => pet('a', index)),
    ...Array.from({ length: 14 }, (_, index) => pet('b', index)),
  ];

  it('gives a photo to about half of each clinic, the same pets every time', () => {
    const rule = { keep: new Set(['a-0']), skip: new Set(['a-1']) };
    const chosen = petsWithPhoto(pets, rule);
    const inClinic = (clinic: string) => [...chosen].filter((id) => id.startsWith(`${clinic}-`));
    expect(inClinic('a')).toHaveLength(7);
    expect(inClinic('b')).toHaveLength(7);
    expect(chosen.has('a-0')).toBe(true);
    expect(chosen.has('a-1')).toBe(false);
    expect([...petsWithPhoto(pets, rule)]).toEqual([...chosen]);
  });
});

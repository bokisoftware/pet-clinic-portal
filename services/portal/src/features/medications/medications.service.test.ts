import { describe, expect, it } from 'vitest';
import { ForbiddenError } from '../../common/http/errors.js';
import { MedicationsService } from './medications.service.js';

describe('MedicationsService', () => {
  it('maps the pet species, caps the limit and skips short queries; admins are refused', async () => {
    const calls: [string, string | undefined, number][] = [];
    const service = new MedicationsService({
      search: async (query, species, limit) => {
        calls.push([query, species, limit]);
        return [];
      },
    });
    const vet = { sub: 'v', role: 'vet' as const, clinicId: 'c' };
    await service.search(vet, ' metacam ', 'dog', 100);
    await service.search(vet, 'drops', undefined);
    await service.search(vet, 'drops', 'other');
    expect(await service.search(vet, 'm', 'dog')).toEqual([]);
    expect(calls).toEqual([
      ['metacam', 'Dog', 30],
      ['drops', undefined, 15],
      ['drops', undefined, 15],
    ]);
    await expect(service.search({ sub: 'a', role: 'admin' }, 'drops', undefined)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});

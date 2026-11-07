import { describe, expect, it } from 'vitest';
import type { Me } from '../../../api/generated';
import { isOtherClinic, roleToSwitchTo } from './RoleGate.helpers';

const vet = { role: 'vet', roles: ['vet', 'admin'], clinicSlug: 'north-paws' } as Me;

describe('RoleGate helpers', () => {
  it('sees an owner page of another clinic', () => {
    expect(isOtherClinic({ ...vet, role: 'owner' }, 'owner', 'lakeside')).toBe(true);
    expect(isOtherClinic({ ...vet, role: 'owner' }, 'owner', 'north-paws')).toBe(false);
    expect(isOtherClinic(vet, 'vet', 'lakeside')).toBe(false);
  });

  it('switches only to a staff role the user holds', () => {
    expect(roleToSwitchTo(vet, 'admin')).toBe('admin');
    expect(roleToSwitchTo(vet, 'vet')).toBeNull();
    expect(roleToSwitchTo({ ...vet, roles: ['vet'] }, 'admin')).toBeNull();
    expect(roleToSwitchTo(vet, 'owner')).toBeNull();
    expect(roleToSwitchTo(null, 'vet')).toBeNull();
  });
});

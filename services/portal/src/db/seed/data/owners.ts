import type { NewOwner } from '../../schema/owners.js';
import { must, type Manifest } from '../manifest.js';

const PHONES: Record<string, string> = {
  miaWalker: '+49 30 23125 417',
  samRiversNorth: '+49 30 23125 682',
  noahReed: '+1 212 555 0148',
  samRiversSouth: '+1 212 555 0172',
};

export function ownerRows(manifest: Manifest): NewOwner[] {
  return Object.entries(manifest.owners).map(([key, owner]) => {
    const user = must(manifest.users, owner.user, 'users');
    if (user.clinic === null) throw new Error(`manifest: owner ${key} points at a user without a clinic`);
    return {
      id: owner.id,
      userId: user.id,
      clinicId: must(manifest.clinics, user.clinic, 'clinics').id,
      phone: PHONES[key] ?? '+00 000 000 0000',
    };
  });
}

import type { NewPet } from '../../schema/pets.js';
import { must, type Manifest } from '../manifest.js';

export function petRows(manifest: Manifest): NewPet[] {
  const pet = (key: string) => must(manifest.pets, key, 'pets');
  const owner = (key: string) => must(manifest.owners, key, 'owners').id;
  const clinic = (key: string) => must(manifest.clinics, key, 'clinics').id;
  return [
    {
      id: pet('max').id,
      ownerId: owner('miaWalker'),
      clinicId: clinic('northPaws'),
      name: 'Max',
      species: 'dog',
      breed: 'Labrador Retriever',
      sex: 'male',
      birthDate: '2019-05-14',
      neutered: true,
      microchip: '985112000000001',
    },
    {
      id: pet('luna').id,
      ownerId: owner('samRiversNorth'),
      clinicId: clinic('northPaws'),
      name: 'Luna',
      species: 'cat',
      breed: 'European Shorthair',
      sex: 'female',
      birthDate: '2021-09-02',
      neutered: true,
      microchip: '985112000000002',
    },
    {
      id: pet('rocky').id,
      ownerId: owner('noahReed'),
      clinicId: clinic('southTails'),
      name: 'Rocky',
      species: 'dog',
      breed: 'Beagle',
      sex: 'male',
      birthDate: '2017-02-20',
      neutered: false,
      microchip: '985112000000003',
    },
    {
      id: pet('biscuit').id,
      ownerId: owner('samRiversSouth'),
      clinicId: clinic('southTails'),
      name: 'Biscuit',
      species: 'rabbit',
      breed: 'Holland Lop',
      sex: 'female',
      birthDate: '2023-03-30',
      neutered: false,
      microchip: null,
    },
  ];
}

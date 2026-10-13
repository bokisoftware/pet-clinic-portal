import { addDays } from '../../../common/time.js'
import type { NewRecord } from '../../schema/records.js'
import { must, type Manifest } from '../manifest.js'

// Section 16.4 records. Offsets like −14d are plain offsets from seed time; nextDueAt/followUpAt are dates.

const dateOnly = (d: Date) => d.toISOString().slice(0, 10)

export function recordRows(m: Manifest, now: Date): NewRecord[] {
  const id = (key: string) => must(m.records, key, 'records')
  const pet = (key: string) => must(m.pets, key, 'pets')
  const user = (key: string) => must(m.users, key, 'users').id
  const clinic = (key: string) => must(m.clinics, key, 'clinics').id
  const at = (days: number) => addDays(now, days)

  const north = clinic('northPaws')
  const south = clinic('southTails')
  const max = pet('max').id
  const luna = pet('luna').id
  const rocky = pet('rocky').id
  const biscuit = pet('biscuit').id

  return [
    // Max — weights by Mia
    {
      id: id('maxWeight1'),
      petId: max,
      clinicId: north,
      authorUserId: user('miaWalker'),
      kind: 'weight',
      occurredAt: at(-90),
      data: { kg: 30.2 },
    },
    {
      id: id('maxWeight2'),
      petId: max,
      clinicId: north,
      authorUserId: user('miaWalker'),
      kind: 'weight',
      occurredAt: at(-60),
      data: { kg: 31.0 },
    },
    {
      id: id('maxWeight3'),
      petId: max,
      clinicId: north,
      authorUserId: user('miaWalker'),
      kind: 'weight',
      occurredAt: at(-30),
      data: { kg: 31.8 },
    },
    {
      id: id('maxWeight4'),
      petId: max,
      clinicId: north,
      authorUserId: user('miaWalker'),
      kind: 'weight',
      occurredAt: at(-7),
      data: { kg: 32.5 },
    },
    // Max — vaccinations by Ana; Rabies due in 5 days triggers the reminder
    {
      id: id('maxRabies'),
      petId: max,
      clinicId: north,
      authorUserId: user('anaNovak'),
      kind: 'vaccination',
      occurredAt: at(-360),
      data: { vaccine: 'Rabies', nextDueAt: dateOnly(at(5)) },
    },
    {
      id: id('maxDhpp'),
      petId: max,
      clinicId: north,
      authorUserId: user('anaNovak'),
      kind: 'vaccination',
      occurredAt: at(-300),
      data: { vaccine: 'DHPP', nextDueAt: dateOnly(at(65)) },
    },
    // Max — visit by Ana with an owner-facing summary
    {
      id: id('maxVisit'),
      petId: max,
      clinicId: north,
      authorUserId: user('anaNovak'),
      kind: 'visit',
      occurredAt: at(-14),
      data: {
        diagnosis: 'Mild otitis externa',
        medications: [{ name: 'Otic drops', dosage: '5 drops per ear, twice daily', durationDays: 7 }],
        followUpAt: dateOnly(at(14)),
      },
      summary:
        'Max has a mild outer-ear infection (otitis externa). Dr. Novak prescribed ear drops: 5 drops in each ear, twice a day, for 7 days. Keep his ears dry after swimming and come back in two weeks so we can check they have cleared up.',
    },
    {
      id: id('maxNote'),
      petId: max,
      clinicId: north,
      authorUserId: user('miaWalker'),
      kind: 'note',
      occurredAt: at(-16),
      data: { text: 'Scratches ears after swimming' },
    },
    // Luna
    {
      id: id('lunaWeight'),
      petId: luna,
      clinicId: north,
      authorUserId: user('samRiversNorth'),
      kind: 'weight',
      occurredAt: at(-30),
      data: { kg: 4.1 },
    },
    {
      id: id('lunaFvrcp'),
      petId: luna,
      clinicId: north,
      authorUserId: user('benCarter'),
      kind: 'vaccination',
      occurredAt: at(-240),
      data: { vaccine: 'FVRCP', nextDueAt: dateOnly(at(120)) },
    },
    // Luna — Rabies due in 9 days with no seeded reminder: the vaccination job creates exactly one (section 22.10)
    {
      id: id('lunaRabies'),
      petId: luna,
      clinicId: north,
      authorUserId: user('benCarter'),
      kind: 'vaccination',
      occurredAt: at(-355),
      data: { vaccine: 'Rabies', nextDueAt: dateOnly(at(9)) },
    },
    // Rocky — Rabies due in 8 days triggers the reminder
    {
      id: id('rockyWeight'),
      petId: rocky,
      clinicId: south,
      authorUserId: user('noahReed'),
      kind: 'weight',
      occurredAt: at(-20),
      data: { kg: 12.4 },
    },
    {
      id: id('rockyRabies'),
      petId: rocky,
      clinicId: south,
      authorUserId: user('weiChen'),
      kind: 'vaccination',
      occurredAt: at(-358),
      data: { vaccine: 'Rabies', nextDueAt: dateOnly(at(8)) },
    },
    {
      id: id('rockyVisit'),
      petId: rocky,
      clinicId: south,
      authorUserId: user('weiChen'),
      kind: 'visit',
      occurredAt: at(-40),
      data: {
        diagnosis: 'Soft-tissue strain, left foreleg',
        medications: [
          { name: 'Anti-inflammatory tablets', dosage: '1 tablet with food, once daily', durationDays: 5 },
        ],
      },
      summary:
        'Rocky strained a muscle in his left front leg. Dr. Chen prescribed a short course of anti-inflammatory tablets (one a day with food for 5 days) and rest: short lead walks only, no jumping, for two weeks.',
    },
    // Biscuit
    {
      id: id('biscuitWeight'),
      petId: biscuit,
      clinicId: south,
      authorUserId: user('samRiversSouth'),
      kind: 'weight',
      occurredAt: at(-10),
      data: { kg: 1.6 },
    },
    {
      id: id('biscuitNote'),
      petId: biscuit,
      clinicId: south,
      authorUserId: user('samRiversSouth'),
      kind: 'note',
      occurredAt: at(-3),
      data: { text: 'Started eating hay again' },
    },
  ]
}

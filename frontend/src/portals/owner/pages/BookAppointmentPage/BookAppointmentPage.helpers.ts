import type { Pet } from '../../../../api/generated';
import type { BookingValues } from '../../../../lib/booking.types';
import { toUuid } from '../../../../lib/ids';

export function initialPetId(pets: Pet[], requested: string | null): string {
  const wanted = toUuid(requested ?? '');
  return pets.find((pet) => pet.id === wanted)?.id ?? pets[0]?.id ?? '';
}

export function stepsReady(values: BookingValues): boolean[] {
  return [
    Boolean(values.petId),
    Boolean(values.vetUserId),
    Boolean(values.startsAt),
    Boolean(values.reason.trim()),
    true,
  ];
}

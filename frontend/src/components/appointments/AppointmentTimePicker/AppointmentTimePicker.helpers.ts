import type { Slot } from '../../../api/generated';
import type { VetSlot } from './AppointmentTimePicker.types';

export function mergeSlots(vetIds: readonly string[], perVet: readonly Slot[][]): VetSlot[] {
  const byStart = new Map<string, VetSlot>();
  perVet.forEach((slots, index) => {
    for (const slot of slots)
      if (!byStart.has(slot.startsAt))
        byStart.set(slot.startsAt, { ...slot, vetUserId: vetIds[index] ?? '' });
  });
  return [...byStart.values()].sort((first, second) => first.startsAt.localeCompare(second.startsAt));
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

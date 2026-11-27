import { useEffect, useEffectEvent, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { getAvailabilityOptions } from '../../../api/generated/@tanstack/react-query.gen';
import { addDaysIso } from '../../../lib/format';
import { DAYS_AHEAD } from './AppointmentTimePicker.constants';
import { daysBetween, mergeSlots } from './AppointmentTimePicker.helpers';
import type { FreeTimesInput } from './AppointmentTimePicker.types';

export function useFreeTimes({
  clinicSlug,
  vetUserId,
  anyOf,
  date,
  durationMinutes,
  onDate,
}: FreeTimesInput) {
  const vetIds = vetUserId ? [vetUserId] : [...(anyOf ?? [])];
  const answers = useQueries({
    queries: vetIds.map((id) => ({
      ...getAvailabilityOptions({
        path: { slug: clinicSlug },
        query: { vetUserId: id, date, durationMinutes },
      }),
      enabled: Boolean(date) && durationMinutes > 0,
    })),
  });
  const loaded = vetIds.length > 0 && answers.every((answer) => answer.isSuccess);
  const slots = loaded
    ? mergeSlots(
        vetIds,
        answers.map((answer) => answer.data?.slots ?? []),
      )
    : undefined;
  const [origin] = useState(date);
  const [picked, setPicked] = useState(false);
  const searching = slots?.length === 0 && !picked && daysBetween(origin, date) < DAYS_AHEAD;
  const advance = useEffectEvent(() => onDate(addDaysIso(date, 1)));
  useEffect(() => {
    if (searching) advance();
  }, [searching, date]);

  return {
    slots,
    pending: !loaded || searching,
    failed: answers.some((answer) => answer.isError),
    retry: () => answers.forEach((answer) => void answer.refetch()),
    vetFor: (startsAt: string) => slots?.find((slot) => slot.startsAt === startsAt)?.vetUserId ?? '',
    chooseDate: (next: string) => {
      setPicked(true);
      onDate(next);
    },
  };
}

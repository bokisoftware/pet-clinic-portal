import { useMutation } from '@tanstack/react-query';
import {
  cancelAppointmentMutation,
  completeAppointmentMutation,
  confirmAppointmentMutation,
  markAppointmentNoShowMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import type { AppointmentActions } from './AppointmentPage.types';

export function useAppointmentActions(appointmentId: string): AppointmentActions {
  const confirm = useMutation(confirmAppointmentMutation());
  const complete = useMutation(completeAppointmentMutation());
  const noShow = useMutation(markAppointmentNoShowMutation());
  const cancel = useMutation(cancelAppointmentMutation());
  const all = [confirm, complete, noShow, cancel];
  const reset = () => all.forEach((action) => action.reset());
  const path = { id: appointmentId };
  return {
    busy: all.some((action) => action.isPending),
    failure: all.find((action) => action.isError)?.error ?? null,
    reset,
    confirm: () => {
      reset();
      confirm.mutate({ path });
    },
    complete: () => {
      reset();
      complete.mutate({ path });
    },
    noShow: () => {
      reset();
      noShow.mutate({ path });
    },
    cancel: (reason, onCancelled) => {
      reset();
      cancel.mutate({ path, body: { reason } }, { onSuccess: onCancelled });
    },
  };
}

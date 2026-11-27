import { useMutation } from '@tanstack/react-query';
import { createClientInviteMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import { useSheet } from '../../../../lib/useSheet';

export function usePatientSheets() {
  const invite = useMutation({ ...createClientInviteMutation(), meta: NO_REFRESH });
  return {
    adding: useSheet(),
    importing: useSheet(),
    booking: useSheet(),
    messaging: useSheet(),
    inviting: useSheet(),
    editing: useSheet(),
    invite,
  };
}

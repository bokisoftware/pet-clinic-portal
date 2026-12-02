import './ThreadActions.css';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';

import { useAuth } from '../../../../../auth/useAuth';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  listClinicStaffOptions,
  updateConversationMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import type { ConversationDetail } from '../../../../../api/generated';

export type Props = { detail: ConversationDetail };

export function ThreadActions({ detail }: Props) {
  const { user } = useAuth();
  const clinicSlug = user?.clinicSlug ?? '';
  const staff = useQuery({
    ...listClinicStaffOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const update = useMutation(updateConversationMutation());
  const path = { id: detail.conversation.id };
  const closed = detail.conversation.status === 'closed';
  return (
    <>
      <TextField
        select
        size="small"
        hiddenLabel
        className="thread-actions-assignee"
        value={detail.conversation.assignedVet?.id ?? ''}
        onChange={(event) => update.mutate({ path, body: { assignedVetUserId: event.target.value || null } })}
        slotProps={{ select: { displayEmpty: true }, htmlInput: { 'aria-label': 'Assigned vet' } }}
        data-testid="assign-select"
      >
        <MenuItem value="">Unassigned</MenuItem>
        {(staff.data ?? []).map((vet) => (
          <MenuItem key={vet.id} value={vet.id}>
            {vet.displayName}
          </MenuItem>
        ))}
      </TextField>
      <Button
        variant="outlined"
        onClick={() => update.mutate({ path, body: { status: closed ? 'open' : 'closed' } })}
        disabled={update.isPending}
        data-testid="toggle-status-button"
      >
        {closed ? 'Reopen' : 'Close thread'}
      </Button>
    </>
  );
}

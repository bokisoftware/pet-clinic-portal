import './ThreadActions.css';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useClinicStaff } from '../../../../../api/hooks/useClinics';
import { useUpdateConversation } from '../../../../../api/hooks/useConversations';
import type { ConversationDetail } from '../../../../../api/types';
import { useAuth } from '../../../../../auth/useAuth';

export function ThreadActions({ detail }: { detail: ConversationDetail }) {
  const { user } = useAuth();
  const staff = useClinicStaff(user?.clinicSlug ?? undefined);
  const update = useUpdateConversation(detail.conversation.id);
  const closed = detail.conversation.status === 'closed';
  return (
    <>
      <TextField
        select
        size="small"
        hiddenLabel
        className="thread-actions-assignee"
        value={detail.conversation.assignedVet?.id ?? ''}
        onChange={(event) => update.mutate({ assignedVetUserId: event.target.value || null })}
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
        onClick={() => update.mutate({ status: closed ? 'open' : 'closed' })}
        disabled={update.isPending}
        data-testid="toggle-status-button"
      >
        {closed ? 'Reopen' : 'Close'}
      </Button>
    </>
  );
}

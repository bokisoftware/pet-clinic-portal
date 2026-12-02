import './ManagerDialog.css';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { errorMessage } from '../../../../../../api/problems';
import { updateStaffMemberMutation } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { StaffDetail } from '../../../../../../api/generated';

export type Props = {
  open: boolean;
  clinicId: string;
  member: StaffDetail | null;
  onClose: () => void;
};

export function ManagerDialog({ open, clinicId, member, onClose }: Props) {
  const update = useMutation(updateStaffMemberMutation());
  const busy = update.isPending;
  const promoting = member ? !member.isManager : true;

  function confirm() {
    if (!member) return;
    update.mutate(
      { path: { id: clinicId, userId: member.id }, body: { isManager: !member.isManager } },
      { onSuccess: () => onClose() },
    );
  }

  return (
    <Dialog
      className="manager-dialog"
      open={open}
      onClose={busy ? undefined : onClose}
      data-testid="manager-dialog"
    >
      <DialogTitle>
        {promoting
          ? `Make ${member?.displayName ?? ''} a manager?`
          : `Remove ${member?.displayName ?? ''} as manager?`}
      </DialogTitle>
      <DialogContent className="content">
        <DialogContentText>
          {promoting
            ? 'Managers can edit the clinic settings and manage its team.'
            : 'They keep their account and appointments.'}
        </DialogContentText>
        {update.isError && (
          <Alert severity="error" data-testid="confirm-error">
            {errorMessage(update.error, 'That did not work. Try again.')}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy} data-testid="cancel-button">
          Cancel
        </Button>
        <Button variant="contained" onClick={confirm} disabled={busy} data-testid="confirm-button">
          {promoting ? 'Make manager' : 'Remove as manager'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

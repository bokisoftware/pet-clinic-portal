import './ManagerDialog.css';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { errorMessage } from '../../../../../../api/client';
import type { TeamMember } from '../../../../../../api/hooks/useAdminClinicTeam';

type Props = {
  member: TeamMember | null;
  busy: boolean;
  onConfirm: (member: TeamMember) => Promise<void>;
  onClose: () => void;
};

export function ManagerDialog({ member, busy, onConfirm, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<TeamMember | null>(member);

  useEffect(() => {
    if (member) {
      setShown(member);
      setError(null);
    }
  }, [member]);

  async function confirm() {
    if (!shown) return;
    setError(null);
    try {
      await onConfirm(shown);
    } catch (failure) {
      setError(errorMessage(failure, 'That did not work. Try again.'));
    }
  }

  const promoting = shown ? !shown.isManager : true;

  return (
    <Dialog
      className="manager-dialog"
      open={member !== null}
      onClose={busy ? undefined : onClose}
      data-testid="manager-dialog"
    >
      <DialogTitle>
        {promoting
          ? `Make ${shown?.displayName ?? ''} a manager?`
          : `Remove ${shown?.displayName ?? ''} as manager?`}
      </DialogTitle>
      <DialogContent className="content">
        <DialogContentText>
          {promoting
            ? 'Managers can edit the clinic settings and manage its team.'
            : 'They keep their account and appointments.'}
        </DialogContentText>
        {error && (
          <Alert severity="error" data-testid="confirm-error">
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy} data-testid="cancel-button">
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => void confirm()}
          disabled={busy}
          data-testid="confirm-button"
        >
          {promoting ? 'Make manager' : 'Remove as manager'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

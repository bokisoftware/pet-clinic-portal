import './ClientInviteDialog.css';
import { useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import { errorMessage } from '../../../../api/client';
import { useClientInvite } from '../../../../api/hooks/useClients';
import { FormSheet } from '../../../../components/FormSheet';

type Props = {
  open: boolean;
  ownerId: string;
  ownerName: string;
  onClose: () => void;
  onCopied: () => void;
};

export function ClientInviteDialog({ open, ownerId, ownerName, onClose, onCopied }: Props) {
  const invite = useClientInvite();
  const [copyFailed, setCopyFailed] = useState(false);
  const { mutate, reset } = invite;

  useEffect(() => {
    if (!open) return;
    reset();
    setCopyFailed(false);
    mutate(ownerId);
  }, [open, ownerId, mutate, reset]);

  const link = invite.data ? `${window.location.origin}${invite.data.path}` : '';

  async function copy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      onCopied();
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <FormSheet
      className="client-invite-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title={`Portal invite for ${ownerName}`}
      onSubmit={(event) => void copy(event)}
      submitLabel="Copy link"
      submitting={!invite.data}
      submitTestId="copy-invite-button"
      testId="client-invite-dialog"
    >
      {invite.isPending && <Skeleton variant="rounded" height={56} />}
      {invite.isError && (
        <Alert severity="error" data-testid="invite-error">
          {errorMessage(invite.error, 'The invite link could not be created.')}
        </Alert>
      )}
      {invite.data && (
        <TextField
          label="Invite link"
          value={link}
          fullWidth
          slotProps={{
            htmlInput: { readOnly: true, 'data-testid': 'invite-link-input' },
          }}
          onFocus={(event) => event.target.select()}
        />
      )}
      {copyFailed && (
        <Alert severity="warning" data-testid="invite-copy-failed">
          Copy failed. Select the link and copy it.
        </Alert>
      )}
    </FormSheet>
  );
}

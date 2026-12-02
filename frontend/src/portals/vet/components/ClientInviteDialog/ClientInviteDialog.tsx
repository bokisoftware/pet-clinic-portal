import { copyText } from '../../../../utils/copyText';
import './ClientInviteDialog.css';
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import { errorMessage } from '../../../../api/problems';
import { FormSheet } from '../../../../components/ui/FormSheet';

export type Props = {
  open: boolean;
  ownerName: string;
  link: string | null;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onCopied: () => void;
};

export function ClientInviteDialog({ open, ownerName, link, pending, error, onClose, onCopied }: Props) {
  const [copyFailed, setCopyFailed] = useState(false);

  async function copy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!link) return;
    if (await copyText(link)) onCopied();
    else setCopyFailed(true);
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
      submitting={!link}
      submitTestId="copy-invite-button"
      testId="client-invite-dialog"
    >
      {pending && <Skeleton variant="rounded" height={56} />}
      {error !== null && (
        <Alert severity="error" data-testid="invite-error">
          {errorMessage(error, 'The invite link could not be created.')}
        </Alert>
      )}
      {link && (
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

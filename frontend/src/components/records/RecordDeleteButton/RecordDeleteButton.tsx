import './RecordDeleteButton.css';
import { useState } from 'react';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { useMutation } from '@tanstack/react-query';
import { deleteRecordMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../auth/useAuth';
import { useNow } from '../../../hooks/useNow';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import type { PetRecord } from '../../../api/generated';

const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

export type Props = { record: PetRecord };

export function RecordDeleteButton({ record }: Props) {
  const { user } = useAuth();
  const now = useNow();
  const [asking, setAsking] = useState(false);
  const remove = useMutation(deleteRecordMutation());
  const mine = user?.id === record.authorUserId;
  if (!mine || now - Date.parse(record.createdAt) > DELETE_WINDOW_MS) return null;
  return (
    <>
      <Tooltip title="Delete">
        <IconButton
          size="small"
          className="record-delete-button"
          aria-label="Delete this record"
          onClick={() => setAsking(true)}
          data-testid="record-delete-button"
        >
          <DeleteIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <ConfirmDialog
        open={asking}
        title="Delete this record?"
        message="You can delete a record for 24 hours after adding it."
        confirmLabel="Delete"
        tone="error"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate({ path: { id: record.id } }, { onSuccess: () => setAsking(false) })}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

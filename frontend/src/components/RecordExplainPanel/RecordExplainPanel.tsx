import './RecordExplainPanel.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloseIcon from '@mui/icons-material/Close';
import { errorMessage } from '../../api/client';
import { useQuery } from '@tanstack/react-query';
import { getRecordExplanationOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../api/queryClient';
import type { PetRecord } from '../../api/generated/portal';
import { RECORD_KIND_LABEL } from '../../lib/records';

type Props = { record: PetRecord; onClose: () => void };

export function RecordExplainPanel({ record, onClose }: Props) {
  const explanation = useQuery({
    ...getRecordExplanationOptions({ path: { id: record.petId, recordId: record.id } }),
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  return (
    <Paper
      variant="outlined"
      className="record-explain-panel"
      data-testid="record-explain-panel"
      role="region"
      aria-label={`${RECORD_KIND_LABEL[record.kind]} explained`}
    >
      <Stack direction="row" className="head">
        <Typography variant="subtitle2" className="title">
          <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
          In plain words
        </Typography>
        <IconButton size="small" aria-label="Close explanation" onClick={onClose} data-testid="explain-close">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
      {explanation.isPending && (
        <Stack className="loading" data-testid="explain-loading">
          <Skeleton variant="text" />
          <Skeleton variant="text" />
          <Skeleton variant="text" width="60%" />
        </Stack>
      )}
      {explanation.isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void explanation.refetch()}>
              Retry
            </Button>
          }
          data-testid="explain-error"
        >
          {errorMessage(explanation.error, 'The explanation is not available right now.')}
        </Alert>
      )}
      {explanation.isSuccess && (
        <Typography variant="body2" className="text" data-testid="explain-text">
          {explanation.data.text}
        </Typography>
      )}
      <Typography variant="caption" className="note" data-testid="explain-note">
        Written by AI as general information. Your vet is the one to ask about your pet.
      </Typography>
    </Paper>
  );
}

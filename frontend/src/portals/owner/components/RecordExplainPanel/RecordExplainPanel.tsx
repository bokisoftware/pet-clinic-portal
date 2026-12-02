import './RecordExplainPanel.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { errorMessage } from '../../../../api/problems';
import { useQuery } from '@tanstack/react-query';
import { getRecordExplanationOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../api/queryClient';
import { RECORD_KIND_LABEL } from '../../../../utils/records';
import type { PetRecord } from '../../../../api/generated';

export type Props = { record: PetRecord; onClose: () => void };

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
        <SparkIcon className="spark" fontSize="small" aria-hidden="true" />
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
          {errorMessage(explanation.error, 'The explanation could not be written. Try again.')}
        </Alert>
      )}
      {explanation.isSuccess && (
        <Typography variant="body2" className="text" data-testid="explain-text">
          {explanation.data.text}
        </Typography>
      )}
      <Typography variant="caption" className="note" data-testid="explain-note">
        AI-written. Ask your vet about your pet.
      </Typography>
    </Paper>
  );
}

import './RecordImportSheet.css';
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import UploadFileIcon from '@mui/icons-material/UploadFileOutlined';
import { errorMessage } from '../../../../../api/problems';
import { fetchSampleLetter } from '../../../../../lib/demoAssets';
import { formatDate } from '../../../../../lib/format';
import { FormSheet } from '../../../../../components/FormSheet';
import { RECORD_KIND_LABEL } from '../../../../../lib/records';
import { describeData } from '../../../lib/patientRecords';
import { DemoWarning } from '../../../../../components/DemoWarning';
import { useAuth } from '../../../../../auth/useAuth';
import { useMutation } from '@tanstack/react-query';
import { extractRecordsMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../../api/queryClient';
import type { Props } from './RecordImportSheet.types';
import { addRecords, extractionOf, importFailure, without } from './RecordImportSheet.helpers';
import { ACCEPT, MAX_BYTES } from './RecordImportSheet.constants';

export function RecordImportSheet({ open, petId, onClose, onImported }: Props) {
  const { user } = useAuth();
  const extract = useMutation({ ...extractRecordsMutation(), meta: NO_REFRESH });
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const extraction = extract.data ? extractionOf(extract.data) : null;
  const importing = useMutation({
    mutationFn: (chosen: number[]) =>
      addRecords(petId, extraction?.candidates ?? [], chosen, (index) => {
        setSelected((current) => without(current, index));
        setSaved((current) => new Set(current).add(index));
      }),
    onSuccess: (added) => {
      onImported(added);
      onClose();
    },
  });
  const busy = extract.isPending || importing.isPending;

  function pick(next: File | undefined) {
    setError(null);
    extract.reset();
    if (!next) return;
    if (next.size > MAX_BYTES) {
      setFile(null);
      setError('Larger than 5 MB');
      return;
    }
    setFile(next);
  }

  async function loadSample() {
    setError(null);
    try {
      pick(await fetchSampleLetter());
    } catch {
      setError('The sample letter could not be loaded');
    }
  }

  function toggle(index: number) {
    setSelected((current) => (current.has(index) ? without(current, index) : new Set(current).add(index)));
  }

  function read() {
    if (!file) {
      setError('Choose a PDF or text file');
      return;
    }
    setError(null);
    extract.mutate(
      { body: { file } },
      { onSuccess: (result) => setSelected(new Set(result.records.map((_, index) => index))) },
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!extraction) read();
    else if (selected.size > 0) importing.mutate([...selected].sort((a, b) => a - b));
  }

  const failure =
    error ??
    (extract.isError ? errorMessage(extract.error, 'The document could not be read.') : null) ??
    (importing.isError ? importFailure(importing.error) : null);

  return (
    <FormSheet
      className="record-import-sheet"
      open={open}
      title="Import records"
      onClose={onClose}
      onSubmit={submit}
      submitLabel={extraction ? 'Add selected' : extract.isPending ? 'Reading' : 'Read document'}
      submitting={busy || (extraction !== null && selected.size === 0)}
      submitTestId={extraction ? 'add-selected-records-button' : 'read-document-button'}
      testId="record-import-sheet"
    >
      <Stack className="body">
        <DemoWarning what="documents are read by AI" />
        <input
          ref={input}
          className="file"
          type="file"
          accept={ACCEPT}
          onChange={(event) => pick(event.target.files?.[0])}
          data-testid="import-file-input"
          aria-label="Document"
        />
        <Stack direction="row" className="picker">
          <Button
            variant="outlined"
            startIcon={<UploadFileIcon />}
            disabled={busy}
            onClick={() => input.current?.click()}
            data-testid="choose-import-file-button"
          >
            {file ? 'Choose another file' : 'Choose file'}
          </Button>
          {user?.demo && !file && (
            <Button disabled={busy} onClick={() => void loadSample()} data-testid="use-sample-letter-button">
              Use the sample referral letter
            </Button>
          )}
          {file && (
            <Typography variant="body2" className="file-name" noWrap data-testid="import-file-name">
              {file.name}
            </Typography>
          )}
        </Stack>
        {extract.isPending && <LinearProgress aria-label="Reading the document" />}
        {extraction && (
          <>
            {extraction.candidates.length === 0 ? (
              <Typography variant="body2" className="muted" data-testid="import-no-records">
                No records found
              </Typography>
            ) : (
              <List disablePadding className="candidates" data-testid="import-candidates">
                {extraction.candidates.map((candidate, index) => (
                  <ListItemButton
                    key={`${candidate.kind}-${candidate.occurredAt}-${index}`}
                    className="candidate"
                    onClick={() => toggle(index)}
                    disabled={importing.isPending || saved.has(index)}
                    data-testid="import-candidate"
                  >
                    <ListItemIcon className="check">
                      <Checkbox
                        edge="start"
                        checked={selected.has(index) || saved.has(index)}
                        tabIndex={-1}
                        disableRipple
                        slotProps={{ input: { 'aria-label': describeData(candidate.input) } }}
                      />
                    </ListItemIcon>
                    <ListItemText
                      primary={describeData(candidate.input)}
                      secondary={`${RECORD_KIND_LABEL[candidate.kind]} · ${formatDate(candidate.occurredAt)}`}
                    />
                  </ListItemButton>
                ))}
              </List>
            )}
            {extraction.dropped > 0 && (
              <Typography variant="body2" className="muted" data-testid="import-dropped">
                {extraction.dropped === 1 ? '1 entry skipped' : `${extraction.dropped} entries skipped`}
              </Typography>
            )}
            {extraction.truncated && (
              <Typography variant="body2" className="muted" data-testid="import-truncated">
                Only the first part of the document was read
              </Typography>
            )}
          </>
        )}
        {failure && (
          <Alert
            severity="error"
            onClose={() => {
              setError(null);
              extract.reset();
              importing.reset();
            }}
            data-testid="import-error"
          >
            {failure}
          </Alert>
        )}
      </Stack>
    </FormSheet>
  );
}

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
import { errorMessage } from '../../../../../api/client';
import { fetchSampleLetter } from '../../../../../lib/demoAssets';
import { formatDate } from '../../../../../lib/format';
import { FormSheet } from '../../../../../components/FormSheet';
import { RECORD_KIND_LABEL } from '../../../../../lib/records';
import { describeData, toCandidate, type RecordCandidate } from '../../../lib/patientRecords';
import { DemoWarning } from '../../../../../components/DemoWarning';
import { useAuth } from '../../../../../auth/useAuth';
import { useMutation } from '@tanstack/react-query';
import { createRecordMutation } from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { extractRecordsMutation } from '../../../../../api/generated/insights/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../../api/queryClient';

type Props = { open: boolean; petId: string; onClose: () => void; onImported: (count: number) => void };

type Extraction = { candidates: RecordCandidate[]; dropped: number; truncated: boolean };

const ACCEPT = 'application/pdf,text/plain';
const MAX_BYTES = 5 * 1024 * 1024;

export function RecordImportSheet({ open, petId, onClose, onImported }: Props) {
  const { user } = useAuth();
  const extract = useMutation({ ...extractRecordsMutation(), meta: NO_REFRESH });
  const createRecord = useMutation(createRecordMutation());
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setFile(null);
    setExtraction(null);
    setSelected(new Set());
    setSaved(new Set());
    setError(null);
    if (input.current) input.current.value = '';
  }

  function close() {
    reset();
    onClose();
  }

  function pick(next: File | undefined) {
    setError(null);
    setExtraction(null);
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
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function read() {
    if (!file) {
      setError('Choose a PDF or text file');
      return;
    }
    setError(null);
    try {
      const result = await extract.mutateAsync({ body: { file } });
      const candidates = result.records.map(toCandidate).filter((c) => c !== null);
      const dropped = result.dropped + result.records.length - candidates.length;
      setExtraction({ candidates, dropped, truncated: result.truncated });
      setSelected(new Set(candidates.map((_, index) => index)));
    } catch (err) {
      setError(errorMessage(err, 'The document could not be read.'));
    }
  }

  async function addSelected() {
    if (!extraction) return;
    const chosen = [...selected].sort((a, b) => a - b);
    if (chosen.length === 0) return;
    setSaving(true);
    setError(null);
    let added = 0;
    try {
      for (const index of chosen) {
        const candidate = extraction.candidates[index];
        if (!candidate) continue;
        await createRecord.mutateAsync({ path: { id: petId }, body: candidate.input });
        added += 1;
        setSelected((current) => {
          const next = new Set(current);
          next.delete(index);
          return next;
        });
        setSaved((current) => new Set(current).add(index));
      }
      reset();
      onImported(added);
      onClose();
    } catch (err) {
      const reason = errorMessage(err, 'Saving failed.');
      setError(added > 0 ? `${added} added. The next one failed: ${reason}` : reason);
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (extraction) void addSelected();
    else void read();
  }

  return (
    <FormSheet
      className="record-import-sheet"
      open={open}
      title="Import records"
      onClose={close}
      onSubmit={submit}
      submitLabel={extraction ? 'Add selected' : extract.isPending ? 'Reading' : 'Read document'}
      submitting={extract.isPending || saving || (extraction !== null && selected.size === 0)}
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
            disabled={extract.isPending || saving}
            onClick={() => input.current?.click()}
            data-testid="choose-import-file-button"
          >
            {file ? 'Choose another file' : 'Choose file'}
          </Button>
          {user?.demo && !file && (
            <Button
              disabled={extract.isPending || saving}
              onClick={() => void loadSample()}
              data-testid="use-sample-letter-button"
            >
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
                    disabled={saving || saved.has(index)}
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
        {error && (
          <Alert severity="error" onClose={() => setError(null)} data-testid="import-error">
            {error}
          </Alert>
        )}
      </Stack>
    </FormSheet>
  );
}

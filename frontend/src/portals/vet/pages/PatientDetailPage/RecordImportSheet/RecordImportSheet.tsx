import { DEMO_REFUSAL } from '../../../../../components/files/UploadSheet/UploadSheet';
import { AiBadge } from '../../../../../components/ui/AiBadge';
import './RecordImportSheet.css';
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import { errorMessage } from '../../../../../api/problems';
import { fetchSampleLetter } from '../../../lib/demoAssets';
import { FormSheet } from '../../../../../components/ui/FormSheet';
import { useAuth } from '../../../../../auth/useAuth';
import { useMutation } from '@tanstack/react-query';
import { extractRecordsMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../../api/queryClient';
import { FilePicker } from './FilePicker';
import { ImportCandidates } from './ImportCandidates';
import { addRecords, extractionOf, importFailure, submitLabelOf, without } from './RecordImportSheet.helpers';
import type { RecordCandidate } from '../../../lib/patientRecords';

export const ACCEPT = 'application/pdf,text/plain';

export type Props = {
  open: boolean;
  petId: string;
  onClose: () => void;
  onImported: (count: number) => void;
};

export type Extraction = { candidates: RecordCandidate[]; dropped: number; truncated: boolean };

export function RecordImportSheet({ open, petId, onClose, onImported }: Props) {
  const { user } = useAuth();
  const extract = useMutation({ ...extractRecordsMutation(), meta: NO_REFRESH });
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
  const [ownFile, setOwnFile] = useState(false);
  const busy = extract.isPending || importing.isPending;

  function pick(next: File | undefined) {
    setError(null);
    extract.reset();
    if (!next) return;
    setFile(next);
    setOwnFile(true);
  }

  async function loadSample() {
    setError(null);
    try {
      pick(await fetchSampleLetter());
      setOwnFile(false);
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
    if (ownFile && user?.demo === true) {
      setError(DEMO_REFUSAL.file);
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
    else if (selected.size > 0) importing.mutate([...selected].sort((first, second) => first - second));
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
      submitLabel={submitLabelOf(extraction !== null, extract.isPending)}
      submitting={busy || (extraction !== null && selected.size === 0)}
      submitTestId={extraction ? 'add-selected-records-button' : 'read-document-button'}
      testId="record-import-sheet"
    >
      <Stack className="body">
        <AiBadge feature="records_import" />
        <FilePicker
          file={file}
          busy={busy}
          offerSample={user?.demo === true}
          onPick={pick}
          onSample={() => void loadSample()}
        />
        {extract.isPending && <LinearProgress aria-label="Extracting records…" />}
        {extraction && (
          <ImportCandidates
            extraction={extraction}
            selected={selected}
            saved={saved}
            disabled={importing.isPending}
            onToggle={toggle}
          />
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

import './VisitNotesEditor.css';
import { useCallback, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import Alert from '@mui/material/Alert';
import IconButton from '@mui/material/IconButton';
import DeleteIcon from '@mui/icons-material/Delete';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';
import clsx from 'clsx';
import { errorMessage, SAVE_FAILED } from '../../../../../api/client';
import { RefineNotePanel } from '../../../../../components/RefineNotePanel';
import type { Appointment, NoteFormat, PetRecord, VisitData } from '../../../../../api/generated/portal';
import { DemoWarning } from '../../../../../components/DemoWarning';
import { appendSpeech, useDictation, type Transcript } from '../../../../../lib/useDictation';
import {
  createRecordMutation,
  structureVisitNotesMutation,
} from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { refineNotes } from '../../../../../api/generated/portal';
import { NO_REFRESH } from '../../../../../api/queryClient';

type Medication = { name: string; dosage: string; durationDays: string };
type Draft = { diagnosis: string; medications: Medication[]; followUpAt: string };

type Props = { appointment: Appointment };

export function toDraft(d: VisitData): Draft {
  return {
    diagnosis: d.diagnosis,
    medications: d.medications.map((m) => ({
      name: m.name,
      dosage: m.dosage,
      durationDays: m.durationDays === undefined ? '' : String(m.durationDays),
    })),
    followUpAt: d.followUpAt ?? '',
  };
}

const EMPTY_DRAFT: Draft = { diagnosis: '', medications: [], followUpAt: '' };

export function VisitNotesEditor({ appointment }: Props) {
  const petId = appointment.petId;
  const structure = useMutation({ ...structureVisitNotesMutation(), meta: NO_REFRESH });
  const createRecord = useMutation(createRecordMutation());
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<PetRecord | null>(null);
  const [refining, setRefining] = useState(false);
  const refine = useCallback(
    async (text: string, format: NoteFormat) =>
      (await refineNotes({ path: { id: petId }, body: { notes: text, format } })).data.refined,
    [petId],
  );
  const dictationBase = useRef('');
  const dictation = useDictation(
    useCallback((transcript: Transcript) => setNotes(appendSpeech(dictationBase.current, transcript)), []),
  );

  function toggleDictation() {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    dictationBase.current = notes;
    dictation.start();
  }

  async function saveAsNote() {
    setError(null);
    try {
      const occurredAt = new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString();
      const record = await createRecord.mutateAsync({
        path: { id: petId },
        body: { kind: 'note', occurredAt, data: { text: notes.trim() } },
      });
      setSaved(record);
      setNotes('');
    } catch (err) {
      setError(errorMessage(err, SAVE_FAILED));
    }
  }

  async function draftFromNotes() {
    setError(null);
    try {
      setDraft(toDraft(await structure.mutateAsync({ path: { id: petId }, body: { rawNotes: notes } })));
    } catch (err) {
      setError(errorMessage(err, 'Drafting failed. Try again.'));
    }
  }

  function update(patch: Partial<Draft>) {
    setDraft((d) => (d ? { ...d, ...patch } : d));
  }

  function updateMedication(i: number, patch: Partial<Medication>) {
    setDraft((d) =>
      d ? { ...d, medications: d.medications.map((m, j) => (j === i ? { ...m, ...patch } : m)) } : d,
    );
  }

  async function save() {
    if (!draft) return;
    setError(null);
    try {
      const data: {
        diagnosis: string;
        medications: { name: string; dosage: string; durationDays?: number }[];
        followUpAt?: string;
      } = {
        diagnosis: draft.diagnosis.trim(),
        medications: draft.medications.map((m) =>
          m.durationDays
            ? { name: m.name.trim(), dosage: m.dosage.trim(), durationDays: Number(m.durationDays) }
            : { name: m.name.trim(), dosage: m.dosage.trim() },
        ),
      };
      if (draft.followUpAt) data.followUpAt = draft.followUpAt;
      const occurredAt = new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString();
      const record = await createRecord.mutateAsync({
        path: { id: petId },
        body: { kind: 'visit', occurredAt, data },
      });
      setSaved(record);
      setDraft(null);
      setNotes('');
    } catch (err) {
      setError(errorMessage(err, SAVE_FAILED));
    }
  }

  const canDraft = notes.trim().length > 0 && !structure.isPending;
  const canSave =
    draft !== null &&
    draft.diagnosis.trim().length > 0 &&
    draft.medications.every(
      (m) => m.name.trim() && m.dosage.trim() && (!m.durationDays || Number(m.durationDays) >= 1),
    ) &&
    !createRecord.isPending;

  return (
    <Paper
      variant="outlined"
      component="section"
      className="visit-notes-editor"
      data-testid="visit-notes-editor"
    >
      <DemoWarning what="notes may go to AI" />
      <TextField
        label="Raw notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        multiline
        minRows={4}
        fullWidth
        slotProps={{ htmlInput: { 'data-testid': 'visit-notes-input' } }}
      />
      {refining && (
        <RefineNotePanel
          source={notes}
          refine={refine}
          onAccept={(refined) => {
            setNotes(refined);
            setRefining(false);
          }}
          onClose={() => setRefining(false)}
        />
      )}
      {dictation.error && (
        <Alert severity="warning" data-testid="dictation-error">
          {dictation.error}
        </Alert>
      )}
      <div className="row">
        {dictation.supported && (
          <Button
            className={clsx('dictate', { listening: dictation.listening })}
            startIcon={dictation.listening ? <StopIcon /> : <MicIcon className="mic" />}
            onClick={toggleDictation}
            aria-pressed={dictation.listening}
            data-testid="dictate-button"
          >
            {dictation.listening ? 'Listening' : 'Dictate'}
          </Button>
        )}
        <Button
          startIcon={<AutoAwesomeIcon />}
          disabled={!notes.trim() || refining}
          onClick={() => setRefining(true)}
          data-testid="refine-with-ai-button"
        >
          Refine with AI
        </Button>
        <Button
          variant="outlined"
          disabled={!canDraft}
          onClick={() => void draftFromNotes()}
          data-testid="draft-from-notes-button"
        >
          {structure.isPending ? 'Reading the notes' : 'Draft from notes'}
        </Button>
        {!draft && (
          <Button onClick={() => setDraft(EMPTY_DRAFT)} data-testid="write-visit-button">
            Write it myself
          </Button>
        )}
        <Button
          disabled={!notes.trim() || createRecord.isPending}
          onClick={() => void saveAsNote()}
          data-testid="save-as-note-button"
        >
          Save as note
        </Button>
      </div>

      {draft && (
        <div className="draft" data-testid="visit-draft">
          <Typography variant="h6" component="h2">
            Visit record
          </Typography>
          <TextField
            label="Diagnosis"
            value={draft.diagnosis}
            onChange={(e) => update({ diagnosis: e.target.value })}
            fullWidth
            slotProps={{ htmlInput: { 'data-testid': 'draft-diagnosis-input' } }}
          />
          <div className="medications">
            {draft.medications.map((m, i) => (
              <div className="medication" key={i} data-testid="draft-medication-row">
                <TextField
                  label="Medication"
                  value={m.name}
                  onChange={(e) => updateMedication(i, { name: e.target.value })}
                  slotProps={{ htmlInput: { 'data-testid': 'draft-medication-name-input' } }}
                />
                <TextField
                  label="Dosage"
                  value={m.dosage}
                  onChange={(e) => updateMedication(i, { dosage: e.target.value })}
                  slotProps={{ htmlInput: { 'data-testid': 'draft-medication-dosage-input' } }}
                />
                <TextField
                  label="Days"
                  type="number"
                  value={m.durationDays}
                  onChange={(e) => updateMedication(i, { durationDays: e.target.value })}
                  slotProps={{ htmlInput: { 'data-testid': 'draft-medication-days-input', min: '1' } }}
                />
                <IconButton
                  aria-label="Remove medication"
                  onClick={() => update({ medications: draft.medications.filter((_, j) => j !== i) })}
                  data-testid="draft-remove-medication-button"
                >
                  <DeleteIcon />
                </IconButton>
              </div>
            ))}
            <Button
              size="small"
              onClick={() =>
                update({ medications: [...draft.medications, { name: '', dosage: '', durationDays: '' }] })
              }
              data-testid="draft-add-medication-button"
            >
              Add medication
            </Button>
          </div>
          <TextField
            label="Follow-up"
            type="date"
            value={draft.followUpAt}
            onChange={(e) => update({ followUpAt: e.target.value })}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { 'data-testid': 'draft-follow-up-input' },
            }}
          />
          <div className="row">
            <Button
              variant="contained"
              disabled={!canSave}
              onClick={() => void save()}
              data-testid="save-visit-button"
            >
              Save visit record
            </Button>
            <Button onClick={() => setDraft(null)} data-testid="discard-draft-button">
              Discard
            </Button>
          </div>
        </div>
      )}

      {error && (
        <Alert severity="error" onClose={() => setError(null)} data-testid="visit-notes-error">
          {error}
        </Alert>
      )}
      {saved && (
        <Alert severity="success" data-testid="visit-saved">
          {saved.summary ?? 'Visit saved.'}
        </Alert>
      )}
    </Paper>
  );
}

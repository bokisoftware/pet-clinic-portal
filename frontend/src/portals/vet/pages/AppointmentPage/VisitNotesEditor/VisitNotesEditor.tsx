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
import { errorMessage, SAVE_FAILED } from '../../../../../api/problems';
import { RefineNotePanel } from '../../../../../components/records/RefineNotePanel';
import { useRefineNotes } from '../../../../../lib/useRefineNotes';
import { DemoWarning } from '../../../../../components/ui/DemoWarning';
import { appendSpeech, useDictation } from '../../../../../lib/useDictation';
import type { Transcript } from '../../../../../lib/useDictation.types';
import {
  createRecordMutation,
  structureVisitNotesMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../../api/queryClient';
import type { Medication, Draft, Props } from './VisitNotesEditor.types';
import { occurredAt, toDraft, visitData } from './VisitNotesEditor.helpers';
import { EMPTY_DRAFT } from './VisitNotesEditor.constants';

export function VisitNotesEditor({ appointment }: Props) {
  const petId = appointment.petId;
  const structure = useMutation({ ...structureVisitNotesMutation(), meta: NO_REFRESH });
  const createRecord = useMutation(createRecordMutation());
  const refine = useRefineNotes(petId);
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [refining, setRefining] = useState(false);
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

  function saveAsNote() {
    createRecord.mutate(
      {
        path: { id: petId },
        body: { kind: 'note', occurredAt: occurredAt(appointment), data: { text: notes.trim() } },
      },
      { onSuccess: () => setNotes('') },
    );
  }

  function draftFromNotes() {
    structure.mutate(
      { path: { id: petId }, body: { rawNotes: notes } },
      { onSuccess: (result) => setDraft(toDraft(result)) },
    );
  }

  function update(patch: Partial<Draft>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  function updateMedication(index: number, patch: Partial<Medication>) {
    setDraft((current) =>
      current
        ? {
            ...current,
            medications: current.medications.map((medication, position) =>
              position === index ? { ...medication, ...patch } : medication,
            ),
          }
        : current,
    );
  }

  function save() {
    if (!draft) return;
    createRecord.mutate(
      {
        path: { id: petId },
        body: { kind: 'visit', occurredAt: occurredAt(appointment), data: visitData(draft) },
      },
      {
        onSuccess: () => {
          setDraft(null);
          setNotes('');
        },
      },
    );
  }

  const canDraft = notes.trim().length > 0 && !structure.isPending;
  const canSave =
    draft !== null &&
    draft.diagnosis.trim().length > 0 &&
    draft.medications.every(
      (medication) =>
        medication.name.trim() &&
        medication.dosage.trim() &&
        (!medication.durationDays || Number(medication.durationDays) >= 1),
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
        onChange={(event) => setNotes(event.target.value)}
        multiline
        minRows={4}
        fullWidth
        slotProps={{ htmlInput: { 'data-testid': 'visit-notes-input' } }}
      />
      {refining && (
        <RefineNotePanel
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
          onClick={() => {
            setRefining(true);
            refine.start(notes);
          }}
          data-testid="refine-with-ai-button"
        >
          Refine with AI
        </Button>
        <Button
          variant="outlined"
          disabled={!canDraft}
          onClick={draftFromNotes}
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
          onClick={saveAsNote}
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
            onChange={(event) => update({ diagnosis: event.target.value })}
            fullWidth
            slotProps={{ htmlInput: { 'data-testid': 'draft-diagnosis-input' } }}
          />
          <div className="medications">
            {draft.medications.map((medication, index) => (
              <div className="medication" key={index} data-testid="draft-medication-row">
                <TextField
                  label="Medication"
                  value={medication.name}
                  onChange={(event) => updateMedication(index, { name: event.target.value })}
                  slotProps={{ htmlInput: { 'data-testid': 'draft-medication-name-input' } }}
                />
                <TextField
                  label="Dosage"
                  value={medication.dosage}
                  onChange={(event) => updateMedication(index, { dosage: event.target.value })}
                  slotProps={{ htmlInput: { 'data-testid': 'draft-medication-dosage-input' } }}
                />
                <TextField
                  label="Days"
                  type="number"
                  value={medication.durationDays}
                  onChange={(event) => updateMedication(index, { durationDays: event.target.value })}
                  slotProps={{ htmlInput: { 'data-testid': 'draft-medication-days-input', min: '1' } }}
                />
                <IconButton
                  aria-label="Remove medication"
                  onClick={() =>
                    update({ medications: draft.medications.filter((_, position) => position !== index) })
                  }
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
            onChange={(event) => update({ followUpAt: event.target.value })}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { 'data-testid': 'draft-follow-up-input' },
            }}
          />
          <div className="row">
            <Button variant="contained" disabled={!canSave} onClick={save} data-testid="save-visit-button">
              Save visit record
            </Button>
            <Button onClick={() => setDraft(null)} data-testid="discard-draft-button">
              Discard
            </Button>
          </div>
        </div>
      )}

      {structure.isError && (
        <Alert severity="error" onClose={structure.reset} data-testid="visit-notes-error">
          {errorMessage(structure.error, 'Drafting failed. Try again.')}
        </Alert>
      )}
      {createRecord.isError && (
        <Alert severity="error" onClose={createRecord.reset} data-testid="visit-notes-error">
          {errorMessage(createRecord.error, SAVE_FAILED)}
        </Alert>
      )}
      {createRecord.data && (
        <Alert severity="success" data-testid="visit-saved">
          {createRecord.data.summary ?? 'Visit saved.'}
        </Alert>
      )}
    </Paper>
  );
}

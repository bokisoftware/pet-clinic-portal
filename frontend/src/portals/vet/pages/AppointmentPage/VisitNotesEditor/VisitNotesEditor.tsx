import { AiBadge } from '../../../../../components/ui/AiBadge';
import { useAiFeature } from '../../../../../lib/useAiFeature';
import './VisitNotesEditor.css';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import { errorMessage, SAVE_FAILED } from '../../../../../api/problems';
import { RefineNotePanel } from '../../../../../components/records/RefineNotePanel';
import { useRefineNotes } from '../../../../../lib/useRefineNotes';
import { DemoWarning } from '../../../../../components/ui/DemoWarning';
import {
  createRecordMutation,
  structureVisitNotesMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../../api/queryClient';
import type { Draft, Props } from './VisitNotesEditor.types';
import { draftComplete, occurredAt, toDraft, visitData } from './VisitNotesEditor.helpers';
import { useNoteDictation } from './VisitNotesEditor.hooks';
import { VisitDraftForm } from './VisitDraftForm';
import { DictationButton } from './DictationButton';
import { EMPTY_DRAFT } from './VisitNotesEditor.constants';

export function VisitNotesEditor({ appointment }: Props) {
  const petId = appointment.petId;
  const structure = useMutation({ ...structureVisitNotesMutation(), meta: NO_REFRESH });
  const createRecord = useMutation(createRecordMutation());
  const refine = useRefineNotes(petId);
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [refining, setRefining] = useState(false);
  const dictation = useNoteDictation(notes, setNotes);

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
  const aiOn = useAiFeature('visit_notes');

  return (
    <Paper
      variant="outlined"
      component="section"
      className="visit-notes-editor"
      data-testid="visit-notes-editor"
    >
      <DemoWarning what="drafts and refined notes are written by AI" />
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
        <DictationButton dictation={dictation} />
        {aiOn && (
          <>
            <Button
              disabled={!notes.trim() || refining}
              onClick={() => {
                setRefining(true);
                refine.start(notes);
              }}
              data-testid="refine-with-ai-button"
            >
              Refine notes
            </Button>
            <Button
              variant="outlined"
              disabled={!canDraft}
              onClick={draftFromNotes}
              data-testid="draft-from-notes-button"
            >
              {structure.isPending ? 'Drafting…' : 'Draft from notes'}
            </Button>
            <AiBadge feature="visit_notes" />
          </>
        )}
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
        <VisitDraftForm
          draft={draft}
          onChange={update}
          canSave={draftComplete(draft) && !createRecord.isPending}
          onSave={save}
          onDiscard={() => setDraft(null)}
        />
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

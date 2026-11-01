import './VisitNotesEditor.css'
import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import DeleteIcon from '@mui/icons-material/Delete'
import { ApiError } from '../../../../../api/client'
import { refineNoteRequest, useCreateRecord, type NoteFormat } from '../../../../../api/hooks/useRecords'
import { RefineNotePanel } from '../../../../../components/RefineNotePanel'
import { useStructureVisitNotes } from '../../../../../api/hooks/useVisitNotes'
import type { Appointment, RecordItem, VisitDraft } from '../../../../../api/types'
import { DemoWarning } from '../../../../../components/DemoWarning'

type Medication = { name: string; dosage: string; durationDays: string }
type Draft = { diagnosis: string; medications: Medication[]; followUpAt: string }

type Props = { appointment: Appointment; onSaved: (record: RecordItem) => void }

export function toDraft(d: VisitDraft): Draft {
  return {
    diagnosis: d.diagnosis,
    medications: d.medications.map((m) => ({
      name: m.name,
      dosage: m.dosage,
      durationDays: m.durationDays === undefined ? '' : String(m.durationDays),
    })),
    followUpAt: d.followUpAt ?? '',
  }
}

const EMPTY_DRAFT: Draft = { diagnosis: '', medications: [], followUpAt: '' }

export function VisitNotesEditor({ appointment, onSaved }: Props) {
  const queryClient = useQueryClient()
  const structure = useStructureVisitNotes(appointment.petId)
  const createRecord = useCreateRecord(appointment.petId)
  const [notes, setNotes] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<RecordItem | null>(null)
  const [refining, setRefining] = useState(false)
  const refine = useCallback(
    (text: string, format: NoteFormat) => refineNoteRequest(appointment.petId, text, format),
    [appointment.petId],
  )

  async function saveAsNote() {
    setError(null)
    try {
      const occurredAt = new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString()
      const record = await createRecord.mutateAsync({
        kind: 'note',
        occurredAt,
        data: { text: notes.trim() },
      })
      setSaved(record)
      setNotes('')
      onSaved(record)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Saving failed. Try again.')
    }
  }

  async function draftFromNotes() {
    setError(null)
    try {
      setDraft(toDraft(await structure.mutateAsync(notes)))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Drafting failed. Try again.')
    }
  }

  function update(patch: Partial<Draft>) {
    setDraft((d) => (d ? { ...d, ...patch } : d))
  }

  function updateMedication(i: number, patch: Partial<Medication>) {
    setDraft((d) =>
      d ? { ...d, medications: d.medications.map((m, j) => (j === i ? { ...m, ...patch } : m)) } : d,
    )
  }

  async function save() {
    if (!draft) return
    setError(null)
    try {
      const data: {
        diagnosis: string
        medications: { name: string; dosage: string; durationDays?: number }[]
        followUpAt?: string
      } = {
        diagnosis: draft.diagnosis.trim(),
        medications: draft.medications.map((m) =>
          m.durationDays
            ? { name: m.name.trim(), dosage: m.dosage.trim(), durationDays: Number(m.durationDays) }
            : { name: m.name.trim(), dosage: m.dosage.trim() },
        ),
      }
      if (draft.followUpAt) data.followUpAt = draft.followUpAt
      const occurredAt = new Date(Math.min(Date.now(), Date.parse(appointment.startsAt))).toISOString()
      const record = await createRecord.mutateAsync({ kind: 'visit', occurredAt, data })
      void queryClient.invalidateQueries({ queryKey: ['appointments', appointment.id] })
      setSaved(record)
      setDraft(null)
      setNotes('')
      onSaved(record)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Saving failed. Try again.')
    }
  }

  const canDraft = notes.trim().length > 0 && !structure.isPending
  const canSave =
    draft !== null &&
    draft.diagnosis.trim().length > 0 &&
    draft.medications.every(
      (m) => m.name.trim() && m.dosage.trim() && (!m.durationDays || Number(m.durationDays) >= 1),
    ) &&
    !createRecord.isPending

  return (
    <Paper
      variant="outlined"
      component="section"
      className="visit-notes-editor"
      data-testid="visit-notes-editor"
    >
      <DemoWarning what="notes can be sent to an AI model" />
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
            setNotes(refined)
            setRefining(false)
          }}
          onClose={() => setRefining(false)}
        />
      )}
      <div className="row">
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
  )
}

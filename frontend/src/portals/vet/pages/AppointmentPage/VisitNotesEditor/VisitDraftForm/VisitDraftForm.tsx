import { PickerField } from '../../../../../../components/ui/PickerField';
import './VisitDraftForm.css';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import type { Medication } from '../VisitNotesEditor';
import type { Draft } from '../VisitNotesEditor';

export type Props = {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  canSave: boolean;
  onSave: () => void;
  onDiscard: () => void;
};

export function VisitDraftForm({ draft, onChange, canSave, onSave, onDiscard }: Props) {
  function updateMedication(index: number, patch: Partial<Medication>) {
    onChange({
      medications: draft.medications.map((medication, position) =>
        position === index ? { ...medication, ...patch } : medication,
      ),
    });
  }

  return (
    <div className="visit-draft-form" data-testid="visit-draft">
      <Typography variant="h6" component="h2">
        Visit record
      </Typography>
      <TextField
        label="Diagnosis"
        value={draft.diagnosis}
        onChange={(event) => onChange({ diagnosis: event.target.value })}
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
                onChange({ medications: draft.medications.filter((_, position) => position !== index) })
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
            onChange({ medications: [...draft.medications, { name: '', dosage: '', durationDays: '' }] })
          }
          data-testid="draft-add-medication-button"
        >
          Add medication
        </Button>
      </div>
      <PickerField
        kind="date"
        label="Follow-up"
        value={draft.followUpAt}
        onChange={(followUpAt) => onChange({ followUpAt })}
        testId="draft-follow-up-input"
      />
      <div className="row">
        <Button variant="contained" disabled={!canSave} onClick={onSave} data-testid="save-visit-button">
          Save visit record
        </Button>
        <Button onClick={onDiscard} data-testid="discard-draft-button">
          Discard
        </Button>
      </div>
    </div>
  );
}

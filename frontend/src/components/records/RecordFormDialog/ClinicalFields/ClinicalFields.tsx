import './ClinicalFields.css';
import { RecordChoiceField } from '../RecordChoiceField';
import { RecordTextField } from '../RecordTextField';
import { VisitMedications } from '../VisitMedications';
import { LAB_FLAGS, MODALITIES, SEVERITIES } from '../RecordFormDialog.constants';
import type { KindFieldsProps } from '../RecordFormDialog.types';

export function ClinicalFields({ kind, control, species, refineAction }: KindFieldsProps) {
  return (
    <div className="clinical-fields">
      {kind === 'visit' && (
        <>
          <RecordTextField
            control={control}
            name="diagnosis"
            label="Diagnosis"
            testId="record-diagnosis-input"
          />
          <VisitMedications control={control} species={species} />
          <RecordTextField
            control={control}
            name="followUpAt"
            label="Follow-up"
            testId="record-follow-up-input"
            type="date"
          />
        </>
      )}
      {kind === 'lab' && (
        <>
          <div className="row">
            <RecordTextField control={control} name="test" label="Test" testId="record-lab-test-input" />
            <RecordTextField
              control={control}
              name="result"
              label="Result"
              testId="record-lab-result-input"
            />
          </div>
          <div className="row">
            <RecordTextField control={control} name="unit" label="Unit" testId="record-lab-unit-input" />
            <RecordTextField
              control={control}
              name="referenceRange"
              label="Reference range"
              testId="record-lab-range-input"
            />
            <RecordChoiceField
              control={control}
              name="flag"
              label="Flag"
              testId="record-lab-flag-select"
              options={LAB_FLAGS}
            />
          </div>
        </>
      )}
      {kind === 'imaging' && (
        <>
          <div className="row">
            <RecordChoiceField
              control={control}
              name="modality"
              label="Modality"
              testId="record-imaging-modality-select"
              options={MODALITIES}
            />
            <RecordTextField
              control={control}
              name="region"
              label="Region"
              testId="record-imaging-region-input"
            />
          </div>
          <RecordTextField
            control={control}
            name="findings"
            label="Findings"
            testId="record-imaging-findings-input"
          />
          {refineAction('findings')}
        </>
      )}
      {kind === 'procedure' && (
        <>
          <RecordTextField
            control={control}
            name="procedure"
            label="Procedure"
            testId="record-procedure-input"
          />
          <RecordTextField
            control={control}
            name="notes"
            label="Notes"
            testId="record-procedure-notes-input"
          />
          {refineAction('notes')}
        </>
      )}
      {kind === 'allergy' && (
        <>
          <div className="row">
            <RecordTextField
              control={control}
              name="substance"
              label="Substance"
              testId="record-allergy-substance-input"
            />
            <RecordChoiceField
              control={control}
              name="severity"
              label="Severity"
              testId="record-allergy-severity-select"
              options={SEVERITIES}
            />
          </div>
          <RecordTextField
            control={control}
            name="reaction"
            label="Reaction"
            testId="record-allergy-reaction-input"
          />
        </>
      )}
    </div>
  );
}

import { useAiFeature } from '../../../../../../lib/useAiFeature';
import './CampaignMain.css';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AiDraftPanel } from '../../AiDraftPanel';
import { AudienceFields } from '../../AudienceFields';
import { EditorSection } from '../../EditorSection';
import { MessageSection } from '../MessageSection';
import type { EditorPartProps } from '../CampaignEditor.types';

export function CampaignMain({ editor, flat }: EditorPartProps) {
  const { form, saving, draft, admin, isNew } = editor;
  const { values, errors } = form;
  const draftsOn = useAiFeature('campaign_drafts');
  return (
    <Stack className="campaign-main">
      {saving.pageError && (
        <Alert severity="error" onClose={saving.clearPageError} data-testid="campaign-error">
          {saving.pageError}
        </Alert>
      )}
      {draftsOn && (
        <EditorSection flat={flat} id="campaign-ai" title="AI draft">
          <AiDraftPanel
            goal={draft.goal}
            onGoal={draft.setGoal}
            onDraft={draft.requestDraft}
            drafting={draft.drafting}
            error={draft.error}
          />
        </EditorSection>
      )}
      <EditorSection flat={flat} id="campaign-audience" title="Audience">
        {admin && isNew && (
          <TextField
            select
            label="Clinic"
            value={values.clinicId}
            onChange={(event) => form.set({ clinicId: event.target.value })}
            error={errors.clinicId !== undefined}
            helperText={errors.clinicId}
            slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'campaign-clinic-select' } }}
          >
            <option value="">Choose a clinic</option>
            {editor.clinics.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>
                {clinic.name}
              </option>
            ))}
          </TextField>
        )}
        {admin && !isNew && (
          <Typography variant="body2" className="muted" data-testid="campaign-clinic">
            {editor.clinicName}
          </Typography>
        )}
        <AudienceFields
          values={values}
          clinicId={values.clinicId}
          onChange={form.set}
          error={errors.audience ?? editor.audienceError}
        />
      </EditorSection>
      <EditorSection flat={flat} id="campaign-message" title="Message">
        <MessageSection form={form} />
      </EditorSection>
    </Stack>
  );
}

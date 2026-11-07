import './CampaignSide.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { campaignErrorMessage } from '../../../../../../lib/campaigns';
import { CampaignPreview } from '../../CampaignPreview';
import { scheduleBounds } from '../../CampaignEditorPage.helpers';
import { EditorSection } from '../../EditorSection';
import { RecipientsCard } from '../../RecipientsCard';
import { SendPanel } from '../../SendPanel';
import type { EditorPartProps } from '../CampaignEditor.types';

export function CampaignSide({ editor, flat }: EditorPartProps) {
  const { data, form, sending } = editor;
  const { values } = form;
  const { preview, synced } = editor.audience;
  const { schedule } = sending;
  return (
    <Stack className="campaign-side">
      <EditorSection flat={flat} id="campaign-recipients" title="Recipients">
        <RecipientsCard
          preview={preview.data}
          hint={values.clinicId ? null : 'Choose a clinic to count the recipients.'}
          loading={preview.isFetching}
          stale={!synced || preview.isPlaceholderData}
          error={
            preview.isError
              ? campaignErrorMessage(preview.error, 'The recipients could not be counted.')
              : null
          }
        />
      </EditorSection>
      <EditorSection
        flat={flat}
        id="campaign-preview"
        title="Preview"
        actions={
          data && (
            <Button onClick={sending.sendTest} disabled={editor.busy} data-testid="send-test-button">
              {sending.testing ? 'Sending' : 'Send a test'}
            </Button>
          )
        }
      >
        <CampaignPreview
          clinicName={editor.clinicName}
          subject={values.subject}
          body={values.body}
          ctaLabel={values.ctaLabel}
          inApp={values.inApp}
          email={values.email}
        />
      </EditorSection>
      {data && (
        <EditorSection flat={flat} id="campaign-send" title="Send">
          <SendPanel
            scheduledAt={data.scheduledAt}
            mode={schedule.mode}
            onMode={schedule.setMode}
            when={schedule.when}
            onWhen={schedule.changeWhen}
            bounds={scheduleBounds(new Date())}
            whenError={form.errors.scheduledAt}
            busy={editor.busy}
            onSend={sending.requestSend}
            onCancel={() => sending.setConfirmCancel(true)}
          />
        </EditorSection>
      )}
    </Stack>
  );
}

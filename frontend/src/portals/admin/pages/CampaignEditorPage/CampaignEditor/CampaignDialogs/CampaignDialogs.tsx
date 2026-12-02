import './CampaignDialogs.css';
import Snackbar from '@mui/material/Snackbar';
import { ConfirmDialog } from '../../../../../../components/ui/ConfirmDialog';
import { sendMessage } from '../CampaignEditor.helpers';
import type { CampaignEditorState } from '../CampaignEditor';

export type Props = { editor: CampaignEditorState };

export function CampaignDialogs({ editor }: Props) {
  const { draft, sending, saving, blocker } = editor;
  const { later, when } = sending.schedule;
  const count = editor.audience.preview.data?.count ?? null;
  return (
    <div className="campaign-dialogs">
      <ConfirmDialog
        open={draft.confirming}
        title="Replace what you wrote with an AI draft?"
        message="The draft replaces the name, subject, message, button and audience."
        confirmLabel="Replace"
        onConfirm={draft.writeDraft}
        onClose={draft.closeConfirm}
      />
      <ConfirmDialog
        open={sending.confirmSend}
        title={later ? 'Schedule this campaign?' : 'Send this campaign now?'}
        {...(count === null ? {} : { message: sendMessage(count, later ? when : null) })}
        confirmLabel={later ? 'Schedule campaign' : 'Send campaign'}
        tone="primary"
        onConfirm={sending.send}
        onClose={() => sending.setConfirmSend(false)}
      />
      <ConfirmDialog
        open={sending.confirmCancel}
        title="Cancel this campaign?"
        message="It will not be sent. A cancelled campaign cannot be sent again."
        confirmLabel="Cancel campaign"
        onConfirm={sending.cancelCampaign}
        onClose={() => sending.setConfirmCancel(false)}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Leave"
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
      <Snackbar
        open={saving.notice !== null}
        autoHideDuration={4000}
        onClose={() => saving.setNotice(null)}
        message={saving.notice}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        data-testid="campaign-notice"
      />
    </div>
  );
}

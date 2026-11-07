import './ConversationThread.css';
import Paper from '@mui/material/Paper';
import { ThreadComposer } from './ThreadComposer';
import { ThreadMessages } from './ThreadMessages';
import { ThreadHeader } from './ThreadHeader';
import type { Props } from './ConversationThread.types';

export function ConversationThread({
  detail,
  viewerIsClinic,
  subtitle,
  back,
  actions,
  canSendPhotos,
  canDraft,
}: Props) {
  const { conversation } = detail;
  const last = detail.messages.at(-1);
  const lastFromOther = last !== undefined && last.author.fromClinic !== viewerIsClinic;
  return (
    <Paper variant="outlined" className="conversation-thread" data-testid="conversation-thread">
      <ThreadHeader
        conversation={conversation}
        showTriage={viewerIsClinic}
        subtitle={subtitle}
        back={back}
        actions={actions}
      />
      <ThreadMessages detail={detail} viewerIsClinic={viewerIsClinic} />
      <ThreadComposer
        conversation={conversation}
        suggestReplies={lastFromOther}
        canSendPhotos={canSendPhotos}
        canDraft={canDraft}
      />
    </Paper>
  );
}

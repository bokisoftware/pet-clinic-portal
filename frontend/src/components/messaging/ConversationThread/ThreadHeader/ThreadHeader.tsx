import { AiBadge } from '../../../../components/ui/AiBadge';
import './ThreadHeader.css';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Link as RouterLink } from 'react-router';
import { StatusDot } from '../../../ui/StatusDot';
import { urgencyTone } from '../../../../utils/status';
import { TRIAGE_ACTION } from '../ConversationThread';
import type { ReactNode } from 'react';
import type { Conversation } from '../../../../api/generated';

export type Props = {
  conversation: Conversation;
  showTriage: boolean;
  subtitle: ReactNode;
  back?: { to: string; label: string } | undefined;
  actions?: ReactNode | undefined;
};

export function ThreadHeader({ conversation, showTriage, subtitle, back, actions }: Props) {
  const triage = showTriage ? (conversation.triage ?? null) : null;
  return (
    <Stack className="thread-header">
      {back && (
        <Link component={RouterLink} to={back.to} className="back" data-testid="back-to-conversations">
          <ArrowBackIcon fontSize="inherit" />
          {back.label}
        </Link>
      )}
      <Stack direction="row" className="title-row">
        <Stack className="titles">
          <Typography variant="h6" component="h2" className="subject" data-testid="conversation-subject">
            {conversation.subject}
          </Typography>
          <Typography variant="body2" className="subtitle">
            {subtitle}
          </Typography>
        </Stack>
        <Stack direction="row" className="actions">
          {conversation.status === 'closed' && (
            <StatusDot label="Closed" tone="neutral" testId="conversation-closed" />
          )}
          {actions}
        </Stack>
      </Stack>
      {triage && (
        <Stack direction="row" className="triage" data-testid="conversation-triage">
          <AiBadge feature="message_triage" />
          <StatusDot label={triage.urgency} tone={urgencyTone(triage.urgency)} testId="triage-urgency" />
          <Typography variant="body2" className="reason">
            {triage.reason}
            {' · '}
            <Typography component="span" variant="body2" className="action" data-testid="triage-action">
              {TRIAGE_ACTION[triage.suggestedAction]}
            </Typography>
          </Typography>
        </Stack>
      )}
    </Stack>
  );
}

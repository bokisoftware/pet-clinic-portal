import './QuickReplies.css';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { useQuickReplies } from '../../api/hooks/useConversations';

type Props = { conversationId: string; lastMessageId: string; onPick: (text: string) => void };

export function QuickReplies({ conversationId, lastMessageId, onPick }: Props) {
  const { data } = useQuickReplies(conversationId, lastMessageId);
  if (!data || data.length === 0) return null;
  return (
    <Stack direction="row" className="quick-replies" data-testid="quick-replies">
      <Typography variant="caption" className="label">
        <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
        Suggested
      </Typography>
      {data.map((text) => (
        <Chip
          key={text}
          label={text}
          variant="outlined"
          onClick={() => onPick(text)}
          className="suggestion"
          data-testid="quick-reply"
        />
      ))}
    </Stack>
  );
}

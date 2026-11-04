import './QuickReplies.css';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { useQuery } from '@tanstack/react-query';
import { suggestQuickReplies } from '../../api/generated/portal';
import { MANUAL_REFRESH } from '../../api/queryClient';

type Props = { conversationId: string; lastMessageId: string; onPick: (text: string) => void };

export function QuickReplies({ conversationId, lastMessageId, onPick }: Props) {
  const { data } = useQuery({
    queryKey: ['suggestQuickReplies', conversationId, lastMessageId],
    queryFn: async () => (await suggestQuickReplies({ path: { id: conversationId } })).data.suggestions,
    staleTime: Infinity,
    retry: false,
    meta: MANUAL_REFRESH,
  });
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

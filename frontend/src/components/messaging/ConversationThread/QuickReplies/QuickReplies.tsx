import './QuickReplies.css';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { useQuery } from '@tanstack/react-query';
import { suggestQuickRepliesOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './QuickReplies.types';

export function QuickReplies({ conversationId, onPick }: Props) {
  const { data } = useQuery({
    ...suggestQuickRepliesOptions({ path: { id: conversationId } }),
    staleTime: Infinity,
    retry: false,
  });
  const suggestions = data?.suggestions ?? [];
  if (suggestions.length === 0) return null;
  return (
    <Stack direction="row" className="quick-replies" data-testid="quick-replies">
      <Typography variant="caption" className="label">
        <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
        Suggested
      </Typography>
      {suggestions.map((text) => (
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

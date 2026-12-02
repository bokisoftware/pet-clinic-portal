import { AiBadge } from '../../../../components/ui/AiBadge';
import './QuickReplies.css';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import { useQuery } from '@tanstack/react-query';
import { suggestQuickRepliesOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import type { AiFeature } from '../../../../api/generated';

export type Props = { conversationId: string; feature: AiFeature; onPick: (text: string) => void };

export function QuickReplies({ conversationId, feature, onPick }: Props) {
  const { data } = useQuery({
    ...suggestQuickRepliesOptions({ path: { id: conversationId } }),
    staleTime: Infinity,
    retry: false,
  });
  const suggestions = data?.suggestions ?? [];
  if (suggestions.length === 0) return null;
  return (
    <Stack direction="row" className="quick-replies" data-testid="quick-replies">
      <AiBadge feature={feature} />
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

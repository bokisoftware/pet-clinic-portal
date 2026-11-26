import './ChatWelcome.css';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AssistantIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { suggestionsFor } from '../ChatPanel/ChatPanel.helpers';
import type { Props } from './ChatWelcome.types';

export function ChatWelcome({ petName, onPick }: Props) {
  return (
    <Stack className="chat-welcome" data-testid="assistant-welcome">
      <span className="mark" aria-hidden="true">
        <AssistantIcon />
      </span>
      <Typography variant="h6" component="h2">
        What would you like to know about {petName}?
      </Typography>
      <Typography variant="body2" className="hint">
        Answers come from {petName}’s records and the clinic’s care articles.
      </Typography>
      <Stack className="suggestions">
        {suggestionsFor(petName).map((suggestion) => (
          <Chip
            key={suggestion}
            className="suggestion"
            label={suggestion}
            variant="outlined"
            onClick={() => onPick(suggestion)}
            data-testid="assistant-suggestion"
          />
        ))}
      </Stack>
    </Stack>
  );
}

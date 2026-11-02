import './QuestionComposer.css';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

const EXAMPLES = [
  'How many appointments were completed this month?',
  'What is the no-show rate this year?',
  'How many patients does each clinic have?',
  'Which vet saw the most appointments last month?',
];

type Props = { busy: boolean; onAsk: (question: string) => Promise<boolean> };

export function QuestionComposer({ busy, onAsk }: Props) {
  const [question, setQuestion] = useState('');

  async function submit(text: string) {
    if (await onAsk(text)) setQuestion('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit(question);
    }
  }

  return (
    <Paper variant="outlined" className="question-composer">
      <form
        className="row"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit(question);
        }}
      >
        <TextField
          className="input"
          hiddenLabel
          multiline
          maxRows={6}
          fullWidth
          value={question}
          placeholder="Ask a question about the data"
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={onKeyDown}
          slotProps={{
            htmlInput: {
              'aria-label': 'Question',
              'data-testid': 'analytics-question-input',
              maxLength: 1000,
            },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          className="ask"
          disabled={busy || !question.trim()}
          data-testid="analytics-ask-button"
        >
          {busy ? 'Working' : 'Ask'}
        </Button>
      </form>
      <Stack direction="row" className="examples">
        {EXAMPLES.map((example) => (
          <Chip
            key={example}
            label={example}
            size="small"
            variant="outlined"
            disabled={busy}
            onClick={() => void submit(example)}
            data-testid="analytics-suggestion"
          />
        ))}
      </Stack>
    </Paper>
  );
}

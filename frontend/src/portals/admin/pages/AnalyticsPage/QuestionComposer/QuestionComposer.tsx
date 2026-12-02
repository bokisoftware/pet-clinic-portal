import { AiBadge } from '../../../../../components/ui/AiBadge';
import './QuestionComposer.css';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

import Typography from '@mui/material/Typography';
import clsx from 'clsx';

const EXAMPLES = [
  'How many appointments were completed this month?',
  'What is the no-show rate this year?',
  'How many patients does each clinic have?',
  'Which vet saw the most appointments last month?',
];

export type Props = { busy: boolean; onAsk: (question: string, onAnswered: () => void) => void };

export function QuestionComposer({ busy, onAsk }: Props) {
  const [question, setQuestion] = useState('');

  function submit(text: string) {
    onAsk(text, () => setQuestion(''));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit(question);
    }
  }

  return (
    <Paper variant="outlined" component="section" className="question-composer">
      <Typography variant="h6" component="h2" className="title">
        Ask a question <AiBadge feature="data_questions" />
      </Typography>
      <form
        className="row"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          submit(question);
        }}
      >
        <TextField
          className="input"
          hiddenLabel
          multiline
          maxRows={6}
          fullWidth
          value={question}
          placeholder="Ask about the data"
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
          <span className="ask-labels">
            <span className={clsx('ask-label', busy && 'hidden')}>Ask</span>
            <span className={clsx('ask-label', !busy && 'hidden')}>Loading</span>
          </span>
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
            onClick={() => submit(example)}
            data-testid="analytics-suggestion"
          />
        ))}
      </Stack>
    </Paper>
  );
}

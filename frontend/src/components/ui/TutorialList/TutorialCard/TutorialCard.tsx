import './TutorialCard.css';
import { useId, useState } from 'react';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DoneIcon from '@mui/icons-material/CheckCircle';
import PlayIcon from '@mui/icons-material/PlayArrowRounded';
import { ROLE_HINTS } from '../../../../lib/guide';
import type { Props } from './TutorialCard.types';

export function TutorialCard({ tutorial, steps, ticks, roles, onStart }: Props) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const count = ticks.filter(Boolean).length;
  const finished = count === steps.length;
  return (
    <article className="tutorial-card" data-testid={`tutorial-${tutorial.id}`}>
      <Stack direction="row" className="top">
        <div className="text">
          <Typography variant="subtitle1" component="h4" className="title">
            {tutorial.title}
          </Typography>
          <Typography variant="body2" className="summary">
            {tutorial.summary}
          </Typography>
        </div>
        <Button
          size="small"
          variant={finished ? 'outlined' : 'contained'}
          startIcon={<PlayIcon />}
          onClick={() => onStart()}
          data-testid={`tutorial-start-${tutorial.id}`}
        >
          {finished ? 'Again' : 'Start'}
        </Button>
      </Stack>
      <Stack direction="row" className="meta">
        <Typography
          variant="caption"
          className={finished ? 'progress finished' : 'progress'}
          data-testid={`tutorial-progress-${tutorial.id}`}
        >
          {finished ? 'Done' : `${String(count)} of ${String(steps.length)} steps done`}
        </Typography>
        <Button
          size="small"
          className="toggle"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((value) => !value)}
          data-testid={`tutorial-steps-${tutorial.id}`}
        >
          {open ? 'Hide steps' : 'Show steps'}
        </Button>
      </Stack>
      <Collapse in={open} unmountOnExit>
        <List dense disablePadding id={listId}>
          {steps.map((step, index) => (
            <ListItem key={`${step.title}:${String(index)}`} disablePadding>
              <ListItemButton
                className="step"
                onClick={() => onStart(index)}
                data-testid={`tutorial-step-${tutorial.id}-${String(index)}`}
                data-done={ticks[index]}
              >
                <ListItemIcon className="icon">
                  {ticks[index] ? (
                    <DoneIcon color="success" fontSize="small" titleAccess="Done" />
                  ) : (
                    <span className="number" aria-hidden="true">
                      {index + 1}
                    </span>
                  )}
                </ListItemIcon>
                <ListItemText primary={step.title} secondary={roles ? ROLE_HINTS[step.role] : undefined} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Collapse>
    </article>
  );
}

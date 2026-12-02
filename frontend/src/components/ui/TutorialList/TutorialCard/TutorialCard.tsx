import './TutorialCard.css';
import { useId, useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import MoreIcon from '@mui/icons-material/ExpandMore';
import LessIcon from '@mui/icons-material/ExpandLess';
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
import type { GuideStep, Tutorial } from '../../../../lib/guide';

export type Props = {
  tutorial: Tutorial;
  steps: GuideStep[];
  ticks: boolean[];
  roles: boolean;
  onStart: (index?: number) => void;
};

export function TutorialCard({ tutorial, steps, ticks, roles, onStart }: Props) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const count = ticks.filter(Boolean).length;
  const finished = count === steps.length;
  return (
    <article className="tutorial-card" data-testid={`tutorial-${tutorial.id}`}>
      <Stack direction="row" className="top">
        <IconButton
          size="small"
          className="toggle"
          aria-label={open ? `Hide the steps of ${tutorial.title}` : `Show the steps of ${tutorial.title}`}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((value) => !value)}
          data-testid={`tutorial-steps-${tutorial.id}`}
        >
          {open ? <LessIcon fontSize="small" /> : <MoreIcon fontSize="small" />}
        </IconButton>
        <Typography variant="body1" component="h4" className="title">
          {tutorial.title}
        </Typography>
        <Typography
          variant="caption"
          className={finished ? 'progress finished' : 'progress'}
          data-testid={`tutorial-progress-${tutorial.id}`}
          role="img"
          aria-label={finished ? 'Done' : `${String(count)} of ${String(steps.length)} steps done`}
        >
          {finished ? (
            <DoneIcon color="success" fontSize="small" />
          ) : (
            count > 0 && `${String(count)}/${String(steps.length)}`
          )}
        </Typography>
        <Tooltip title={finished ? 'Run again' : 'Start'}>
          <IconButton
            size="small"
            className="start"
            aria-label={finished ? `Run ${tutorial.title} again` : `Start ${tutorial.title}`}
            onClick={() => onStart()}
            data-testid={`tutorial-start-${tutorial.id}`}
          >
            <PlayIcon />
          </IconButton>
        </Tooltip>
      </Stack>
      <Collapse in={open} unmountOnExit>
        <Typography variant="body2" className="summary">
          {tutorial.summary}
        </Typography>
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

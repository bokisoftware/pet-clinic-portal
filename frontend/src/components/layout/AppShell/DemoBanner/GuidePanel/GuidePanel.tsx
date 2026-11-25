import './GuidePanel.css';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { Link as RouterLink } from 'react-router';
import { PUBLIC } from '../../../../../app/paths';
import { TutorialList } from '../../../../guide/TutorialList';
import type { Props } from './GuidePanel.types';

export function GuidePanel({ open, onClose }: Props) {
  return (
    <Drawer anchor="right" open={open} onClose={onClose} classes={{ paper: 'guide-panel' }}>
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          Guide
        </Typography>
        <IconButton aria-label="Close the guide" onClick={onClose} data-testid="guide-close">
          <CloseIcon />
        </IconButton>
      </Stack>
      <Typography variant="body2" className="intro">
        Each walkthrough takes you to the right page, in the right role, and ticks its steps off as you go.
        Everything happens in this browser.
      </Typography>
      {open && <TutorialList onStart={onClose} />}
      <Typography variant="body2" className="links">
        <Link component={RouterLink} to={PUBLIC.demoHow} onClick={onClose} data-testid="guide-how">
          How the demo works
        </Link>
        {' · '}
        <Link component={RouterLink} to={PUBLIC.demoAi} onClick={onClose} data-testid="guide-ai">
          AI features
        </Link>
      </Typography>
    </Drawer>
  );
}

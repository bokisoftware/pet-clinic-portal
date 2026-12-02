import { useQuery } from '@tanstack/react-query';
import { getDemoConfigOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../../auth/useAuth';
import { demoInboxUrl } from '../../../../../lib/demo';
import './GuidePanel.css';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { Link as RouterLink } from 'react-router';
import { PUBLIC } from '../../../../../app/paths';
import { TutorialList } from '../../../../ui/TutorialList';

export type Props = { open: boolean; onClose: () => void };

export function GuidePanel({ open, onClose }: Props) {
  const { user } = useAuth();
  const config = useQuery({ ...getDemoConfigOptions(), staleTime: Infinity, retry: 1 });
  const inbox = user?.demo && config.data?.inbox ? demoInboxUrl(user.clinicSlug) : null;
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
      {open && <TutorialList onStart={onClose} />}
      <Typography variant="body2" className="links">
        <Link component={RouterLink} to={PUBLIC.demoHow} onClick={onClose} data-testid="guide-how">
          How the demo works
        </Link>
        {' · '}
        <Link component={RouterLink} to={PUBLIC.demoAi} onClick={onClose} data-testid="guide-ai">
          AI features
        </Link>
        {inbox && (
          <>
            {' · '}
            <Link href={inbox} target="_blank" rel="noreferrer" data-testid="guide-inbox">
              Demo inbox
            </Link>
          </>
        )}
      </Typography>
    </Drawer>
  );
}

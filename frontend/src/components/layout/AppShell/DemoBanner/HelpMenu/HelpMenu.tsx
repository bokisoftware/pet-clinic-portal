import './HelpMenu.css';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import TourIcon from '@mui/icons-material/TourOutlined';
import ChecklistIcon from '@mui/icons-material/ChecklistOutlined';
import InfoIcon from '@mui/icons-material/InfoOutlined';
import AiIcon from '@mui/icons-material/AutoAwesomeOutlined';
import EventsIcon from '@mui/icons-material/StreamOutlined';
import { Link as RouterLink } from 'react-router';
import { requestTour } from '../../../../../lib/tours';
import { PUBLIC } from '../../../../../app/paths';
import type { Props } from './HelpMenu.types';

export function HelpMenu({ anchor, portal, onClose, onScenarios, onEvents }: Props) {
  function choose(action: () => void) {
    onClose();
    action();
  }

  return (
    <Menu
      className="help-menu"
      anchorEl={anchor}
      open={anchor !== null}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      data-testid="help-menu"
    >
      <MenuItem onClick={() => choose(() => requestTour(portal))} data-testid="help-tour">
        <ListItemIcon>
          <TourIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Tour this portal</ListItemText>
      </MenuItem>
      <MenuItem onClick={() => choose(onScenarios)} data-testid="help-scenarios">
        <ListItemIcon>
          <ChecklistIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Guided scenarios</ListItemText>
      </MenuItem>
      <MenuItem onClick={() => choose(onEvents)} data-testid="help-events">
        <ListItemIcon>
          <EventsIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Under the hood</ListItemText>
      </MenuItem>
      <MenuItem component={RouterLink} to={PUBLIC.demoHow} onClick={onClose} data-testid="help-how">
        <ListItemIcon>
          <InfoIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>How the demo works</ListItemText>
      </MenuItem>
      <MenuItem component={RouterLink} to={PUBLIC.demoAi} onClick={onClose} data-testid="help-ai">
        <ListItemIcon>
          <AiIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>AI features</ListItemText>
      </MenuItem>
    </Menu>
  );
}

import './RoleMenu.css';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/CheckOutlined';
import { ROLE_OPTIONS } from '../DemoBanner.constants';
import type { Props } from './RoleMenu.types';

export function RoleMenu({ anchor, current, onClose, onChoose }: Props) {
  return (
    <Menu
      className="demo-role-menu"
      anchorEl={anchor}
      open={anchor !== null}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      data-testid="demo-role-menu"
    >
      {ROLE_OPTIONS.map((option) => (
        <MenuItem
          key={option.role}
          selected={option.role === current}
          onClick={() => onChoose(option.role)}
          data-testid={`demo-role-${option.role}`}
        >
          <ListItemIcon>{option.role === current && <CheckIcon fontSize="small" />}</ListItemIcon>
          <ListItemText primary={option.label} secondary={option.portal} />
        </MenuItem>
      ))}
      <Typography variant="caption" component="li" className="note" role="note" data-testid="demo-role-note">
        All three share this clinic, in this browser only.
      </Typography>
    </Menu>
  );
}
